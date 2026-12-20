import type { createUserSchema, Employee, updateUserSchema } from "@intranet/shared";
import type { z } from "zod";
import { auth } from "../../lib/auth.js";
import { HttpError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export async function list(): Promise<Employee[]> {
  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    include: { memberships: { select: { projectId: true, accessRoleId: true } } },
  });
  return users.map((u) => ({
    id: u.id, name: u.name, email: u.email,
    role: u.role === "admin" ? "admin" : "user",
    memberships: u.memberships, active: !u.banned,
  }));
}

type Memberships = z.infer<typeof createUserSchema>["memberships"];

async function checkMemberships(memberships: Memberships) {
  const ids = memberships.map((m) => m.projectId);
  const found = await prisma.project.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw new HttpError(400, "Hay proyectos repetidos o que no existen");
  const roleIds = [...new Set(memberships.flatMap((m) => m.accessRoleId ?? []))];
  if ((await prisma.accessRole.count({ where: { id: { in: roleIds } } })) !== roleIds.length) {
    throw new HttpError(400, "Algún rol no existe");
  }
}

export async function create({ memberships, ...body }: z.infer<typeof createUserSchema>) {
  // Comprobar antes de crear, para no dejar la cuenta a medias
  if (await prisma.user.findUnique({ where: { email: body.email } })) {
    throw new HttpError(409, "Ya existe un usuario con ese email");
  }
  await checkMemberships(memberships);
  const { user } = await auth.api.createUser({ body });
  await prisma.membership.createMany({ data: memberships.map((m) => ({ ...m, userId: user.id })) });
}

export async function update(id: string, currentId: string, input: z.infer<typeof updateUserSchema>) {
  const { active, memberships, ...data } = input;
  if (id === currentId && (!active || data.role !== "admin")) {
    throw new HttpError(400, "No puedes desactivarte ni quitarte el rol de admin");
  }
  await checkMemberships(memberships);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { ...data, banned: !active } });
    await tx.membership.deleteMany({ where: { userId: id } });
    await tx.membership.createMany({ data: memberships.map((m) => ({ ...m, userId: id })) });
    if (!active) await tx.session.deleteMany({ where: { userId: id } });
  });
}
