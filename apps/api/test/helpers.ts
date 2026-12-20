import request from "supertest";
import { app } from "../src/app.js";
import { auth } from "../src/lib/auth.js";
import { prisma } from "../src/lib/prisma.js";

const origin = "http://localhost:5173";
const password = "clave-de-prueba-123";

export async function resetDatabase() {
  if (!process.env.DATABASE_URL?.endsWith("_test")) {
    throw new Error("Las pruebas solo pueden borrar una base de datos de prueba");
  }
  await prisma.$transaction([
    prisma.task.deleteMany(),
    prisma.membership.deleteMany(),
    prisma.session.deleteMany(),
    prisma.account.deleteMany(),
    prisma.verification.deleteMany(),
    prisma.user.deleteMany(),
    prisma.project.deleteMany(),
    prisma.accessRole.deleteMany(),
  ]);
}

type NewUser = {
  name: string;
  role?: "admin" | "user";
  memberships?: { projectId: string; accessRoleId?: string }[];
};

export async function createUser({ name, role = "user", memberships = [] }: NewUser) {
  const email = `${name}@prueba.test`;
  const { user } = await auth.api.createUser({ body: { email, password, name, role } });
  await prisma.membership.createMany({
    data: memberships.map((m) => ({ accessRoleId: null, ...m, userId: user.id })),
  });
  return { id: user.id, email };
}

export const attemptLogin = (email: string, agent = request(app)) =>
  agent.post("/api/auth/sign-in/email").set("Origin", origin).send({ email, password });

export async function login(email: string) {
  const agent = request.agent(app);
  const response = await attemptLogin(email, agent as unknown as ReturnType<typeof request>);
  if (response.status !== 200) throw new Error(`No se pudo iniciar sesión como ${email}`);
  return agent;
}

let counter = 0;
export const createTask = (
  projectId: string,
  assigneeId: string,
  createdById: string,
  status: "TODO" | "IN_PROGRESS" | "DONE" = "TODO",
) =>
  prisma.task.create({
    data: { title: `Tarea ${++counter}`, projectId, assigneeId, createdById, status, position: counter },
  });

export const taskBody = (
  task: Awaited<ReturnType<typeof createTask>>,
  changes: Record<string, unknown> = {},
) => ({
  title: task.title,
  description: task.description,
  projectId: task.projectId,
  assigneeId: task.assigneeId,
  dueDate: null,
  ...changes,
});
