import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { attemptLogin, createTask, createUser, login, resetDatabase, taskBody } from "./helpers.js";

type Agent = Awaited<ReturnType<typeof login>>;
let projectA: { id: string };
let projectB: { id: string };
let admin: { id: string };
let member: { id: string };
let leader: { id: string };
let outsider: { id: string };
let adminAgent: Agent;
let memberAgent: Agent;
let leaderAgent: Agent;
let outsiderAgent: Agent;

const visibleIds = async (agent: Agent) =>
  (await agent.get("/api/tasks")).body.map((task: { id: string }) => task.id);

beforeAll(async () => {
  await resetDatabase();
  projectA = await prisma.project.create({ data: { name: "Proyecto A" } });
  projectB = await prisma.project.create({ data: { name: "Proyecto B" } });
  const leaderRole = await prisma.accessRole.create({
    data: { name: "Líder", canCreate: true, canEdit: true, canDelete: true, canAssign: true },
  });
  admin = await createUser({ name: "admin", role: "admin" });
  member = await createUser({ name: "miembro", memberships: [{ projectId: projectA.id }] });
  leader = await createUser({
    name: "lider",
    memberships: [{ projectId: projectA.id, accessRoleId: leaderRole.id }, { projectId: projectB.id }],
  });
  outsider = await createUser({ name: "externo" });
  adminAgent = await login("admin@prueba.test");
  memberAgent = await login("miembro@prueba.test");
  leaderAgent = await login("lider@prueba.test");
  outsiderAgent = await login("externo@prueba.test");
});

describe("visitante sin sesión", () => {
  it.each(["/api/me", "/api/tasks", "/api/tasks/options", "/api/projects", "/api/users", "/api/roles"])(
    "recibe 401 en %s",
    async (path) => {
      expect((await request(app).get(path)).status).toBe(401);
    },
  );

  it("no puede registrarse", async () => {
    const response = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", "http://localhost:5173")
      .send({ email: "nuevo@prueba.test", password: "clave-de-prueba-123", name: "Nuevo" });
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await prisma.user.count({ where: { email: "nuevo@prueba.test" } })).toBe(0);
  });
});

describe("rutas de administración", () => {
  it.each(["/api/projects", "/api/users", "/api/roles"])("el empleado recibe 403 en %s", async (path) => {
    expect((await memberAgent.get(path)).status).toBe(403);
    expect((await memberAgent.post(path).send({})).status).toBe(403);
  });

  it("el empleado no usa los endpoints de administración de Better Auth", async () => {
    expect((await memberAgent.get("/api/auth/admin/list-users")).status).toBe(403);
  });

  it.each(["/api/projects", "/api/users", "/api/roles"])("el admin accede a %s", async (path) => {
    expect((await adminAgent.get(path)).status).toBe(200);
  });
});

describe("empleado sin rol", () => {
  it("solo ve las tareas que tiene asignadas en sus proyectos", async () => {
    const own = await createTask(projectA.id, member.id, admin.id);
    const others = await createTask(projectA.id, leader.id, admin.id);
    const elsewhere = await createTask(projectB.id, member.id, admin.id);
    const ids = await visibleIds(memberAgent);
    expect(ids).toContain(own.id);
    expect(ids).not.toContain(others.id);
    expect(ids).not.toContain(elsewhere.id);
  });

  it("no puede crear, editar ni eliminar tareas", async () => {
    const own = await createTask(projectA.id, member.id, admin.id);
    const create = await memberAgent.post("/api/tasks").send(taskBody(own, { assigneeId: member.id }));
    const edit = await memberAgent.put(`/api/tasks/${own.id}`).send(taskBody(own, { title: "Otro título" }));
    const remove = await memberAgent.delete(`/api/tasks/${own.id}`);
    expect([create.status, edit.status, remove.status]).toEqual([403, 403, 403]);
  });

  it("mueve una tarea propia y el orden persiste", async () => {
    const [first, second, third] = [
      await createTask(projectA.id, member.id, admin.id, "IN_PROGRESS"),
      await createTask(projectA.id, member.id, admin.id, "IN_PROGRESS"),
      await createTask(projectA.id, member.id, admin.id, "IN_PROGRESS"),
    ];
    const move = await memberAgent
      .patch(`/api/tasks/${third.id}/move`)
      .send({ status: "IN_PROGRESS", beforeId: first.id });
    expect(move.status).toBe(204);
    const mine = new Set([first.id, second.id, third.id]);
    const order = (await visibleIds(memberAgent)).filter((id: string) => mine.has(id));
    expect(order).toEqual([third.id, first.id, second.id]);
  });

  it("no puede mover una tarea ajena", async () => {
    const others = await createTask(projectA.id, leader.id, admin.id);
    const response = await memberAgent.patch(`/api/tasks/${others.id}/move`).send({ status: "DONE", beforeId: null });
    expect(response.status).toBe(404);
  });

  it("un usuario sin proyectos no ve nada", async () => {
    expect(await visibleIds(outsiderAgent)).toEqual([]);
  });
});

describe("rol distinto por proyecto", () => {
  it("con rol completo en A ve todo A, y en B solo lo asignado a él", async () => {
    const inA = await createTask(projectA.id, member.id, admin.id);
    const ownInB = await createTask(projectB.id, leader.id, admin.id);
    const othersInB = await createTask(projectB.id, admin.id, admin.id);
    const ids = await visibleIds(leaderAgent);
    expect(ids).toContain(inA.id);
    expect(ids).toContain(ownInB.id);
    expect(ids).not.toContain(othersInB.id);
  });

  it("puede crear, asignar, editar y eliminar en A", async () => {
    const seed = await createTask(projectA.id, member.id, admin.id);
    const create = await leaderAgent.post("/api/tasks").send(taskBody(seed, { assigneeId: member.id }));
    const edit = await leaderAgent.put(`/api/tasks/${seed.id}`).send(taskBody(seed, { title: "Nuevo título" }));
    const remove = await leaderAgent.delete(`/api/tasks/${seed.id}`);
    expect([create.status, edit.status, remove.status]).toEqual([204, 204, 204]);
  });

  it("no puede asignar a alguien que no pertenece al proyecto", async () => {
    const seed = await createTask(projectA.id, member.id, admin.id);
    const response = await leaderAgent.post("/api/tasks").send(taskBody(seed, { assigneeId: outsider.id }));
    expect(response.status).toBe(400);
  });

  it("sin rol en B no puede crear, editar ni eliminar, pero sí mover lo suyo", async () => {
    const own = await createTask(projectB.id, leader.id, admin.id);
    const create = await leaderAgent.post("/api/tasks").send(taskBody(own));
    const edit = await leaderAgent.put(`/api/tasks/${own.id}`).send(taskBody(own, { title: "Otro título" }));
    const remove = await leaderAgent.delete(`/api/tasks/${own.id}`);
    const move = await leaderAgent.patch(`/api/tasks/${own.id}/move`).send({ status: "DONE", beforeId: null });
    expect([create.status, edit.status, remove.status, move.status]).toEqual([403, 403, 403, 204]);
  });

  it("no toca tareas de B que no tiene asignadas", async () => {
    const others = await createTask(projectB.id, admin.id, admin.id);
    expect((await leaderAgent.delete(`/api/tasks/${others.id}`)).status).toBe(404);
  });
});

describe("cuentas", () => {
  it("el admin no puede desactivarse a sí mismo", async () => {
    const response = await adminAgent
      .put(`/api/users/${admin.id}`)
      .send({ name: "admin", email: "admin@prueba.test", role: "admin", memberships: [], active: false });
    expect(response.status).toBe(400);
  });

  it("un usuario desactivado pierde la sesión y no puede volver a entrar", async () => {
    const temporary = await createUser({ name: "temporal" });
    const agent = await login("temporal@prueba.test");
    const response = await adminAgent
      .put(`/api/users/${temporary.id}`)
      .send({ name: "temporal", email: "temporal@prueba.test", role: "user", memberships: [], active: false });
    expect(response.status).toBe(204);
    expect((await agent.get("/api/me")).status).toBe(401);
    expect((await attemptLogin("temporal@prueba.test")).status).toBeGreaterThanOrEqual(400);
  });
});
