import type { moveTaskSchema, Permissions, Task, TaskOptions, taskSchema } from "@intranet/shared";
import type { z } from "zod";
import { HttpError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

type Input = z.infer<typeof taskSchema>;
export type Actor = { id: string; isAdmin: boolean; projects: Map<string, Permissions> };

const all: Permissions = { canCreate: true, canEdit: true, canDelete: true, canAssign: true };
const none: Permissions = { canCreate: false, canEdit: false, canDelete: false, canAssign: false };

// Los permisos se leen de la base de datos en cada petición
export async function loadActor(id: string): Promise<Actor> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id },
    include: { memberships: { include: { accessRole: true } } },
  });
  const projects = new Map<string, Permissions>(
    user.memberships.map(({ projectId, accessRole: r }) => [projectId, r
      ? { canCreate: r.canCreate, canEdit: r.canEdit, canDelete: r.canDelete, canAssign: r.canAssign }
      : none]),
  );
  return { id, isAdmin: user.role === "admin", projects };
}

const permsIn = (actor: Actor, projectId: string) =>
  actor.isAdmin ? all : (actor.projects.get(projectId) ?? none);

function visibleTo(actor: Actor) {
  if (actor.isAdmin) return {};
  const seesAll = [...actor.projects].filter(([, p]) => p.canEdit || p.canDelete || p.canAssign).map(([id]) => id);
  return {
    OR: [
      { projectId: { in: seesAll } },
      { assigneeId: actor.id, projectId: { in: [...actor.projects.keys()] } },
    ],
  };
}

const canMove = (actor: Actor, task: { projectId: string; assigneeId: string }) =>
  task.assigneeId === actor.id || permsIn(actor, task.projectId).canEdit;
const forbidden = () => new HttpError(403, "No tienes permiso");

async function findVisible(actor: Actor, id: string) {
  // Una tarea fuera de tu alcance responde igual que una inexistente
  const task = await prisma.task.findFirst({ where: { id, ...visibleTo(actor) } });
  if (!task) throw new HttpError(404, "Tarea no encontrada");
  return task;
}

export async function list(actor: Actor): Promise<Task[]> {
  const tasks = await prisma.task.findMany({
    where: visibleTo(actor),
    include: { assignee: { select: { name: true } }, project: { select: { name: true } } },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  return tasks.map((t) => ({
    id: t.id, title: t.title, description: t.description, status: t.status,
    projectId: t.projectId, projectName: t.project.name,
    assigneeId: t.assigneeId, assigneeName: t.assignee.name,
    dueDate: t.dueDate?.toISOString().slice(0, 10) ?? null,
    canMove: canMove(actor, t),
    canEdit: permsIn(actor, t.projectId).canEdit,
    canAssign: permsIn(actor, t.projectId).canAssign,
    canDelete: permsIn(actor, t.projectId).canDelete,
  }));
}

export async function options(actor: Actor): Promise<TaskOptions> {
  const projects = await prisma.project.findMany({
    where: actor.isAdmin ? {} : { id: { in: [...actor.projects.keys()] } },
    orderBy: { name: "asc" },
    include: {
      members: {
        where: { user: { NOT: { banned: true } } },
        include: { user: { select: { id: true, name: true } } },
      },
    },
  });
  return {
    projects: projects.map(({ id, name, members }) => {
      const permissions = permsIn(actor, id);
      // Sin permiso de asignar no se revela quién más está en el proyecto
      const users = members.map((m) => m.user).filter((u) => permissions.canAssign || u.id === actor.id);
      return { id, name, permissions, members: users };
    }),
  };
}

async function checkAssignee({ assigneeId, projectId }: Input) {
  const member = await prisma.membership.findUnique({
    where: { userId_projectId: { userId: assigneeId, projectId } },
    include: { user: true },
  });
  if (!member || member.user.banned) {
    throw new HttpError(400, "El responsable debe ser un miembro activo del proyecto");
  }
}

const toData = (input: Input) => ({ ...input, dueDate: input.dueDate ? new Date(input.dueDate) : null });

export async function create(actor: Actor, input: Input) {
  const perms = permsIn(actor, input.projectId);
  if (!perms.canCreate) throw forbidden();
  if (!perms.canAssign && input.assigneeId !== actor.id) throw forbidden();
  await checkAssignee(input);
  const last = await prisma.task.aggregate({ where: { status: "TODO" }, _max: { position: true } });
  await prisma.task.create({
    data: { ...toData(input), createdById: actor.id, position: (last._max.position ?? -1) + 1 },
  });
}

export async function update(actor: Actor, id: string, input: Input) {
  const task = await findVisible(actor, id);
  const reassigned = task.assigneeId !== input.assigneeId;
  const moved = task.projectId !== input.projectId;
  const edited = moved || task.title !== input.title || task.description !== input.description ||
    (task.dueDate?.toISOString().slice(0, 10) ?? null) !== input.dueDate;
  const from = permsIn(actor, task.projectId);
  const to = permsIn(actor, input.projectId);
  if ((edited && !from.canEdit) || (moved && !to.canEdit) || (reassigned && !to.canAssign)) throw forbidden();
  if (reassigned || moved) await checkAssignee(input);
  await prisma.task.update({ where: { id }, data: toData(input) });
}

export async function remove(actor: Actor, id: string) {
  const task = await findVisible(actor, id);
  if (!permsIn(actor, task.projectId).canDelete) throw forbidden();
  await prisma.task.delete({ where: { id } });
}

export async function move(actor: Actor, id: string, { status, beforeId }: z.infer<typeof moveTaskSchema>) {
  const task = await findVisible(actor, id);
  if (!canMove(actor, task)) throw forbidden();
  if (beforeId) await findVisible(actor, beforeId);

  await prisma.$transaction(async (tx) => {
    const column = await tx.task.findMany({
      where: { status, id: { not: id } },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    const index = beforeId ? column.findIndex((t) => t.id === beforeId) : column.length;
    if (index < 0) throw new HttpError(409, "El tablero cambió. Recarga la página.");
    column.splice(index, 0, task);

    for (const [position, t] of column.entries()) {
      if (t.id === id) await tx.task.update({ where: { id }, data: { status, position } });
      else if (t.position !== position) await tx.task.update({ where: { id: t.id }, data: { position } });
    }
  });
}
