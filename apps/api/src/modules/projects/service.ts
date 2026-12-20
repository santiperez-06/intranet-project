import type { projectSchema } from "@intranet/shared";
import type { z } from "zod";
import { HttpError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

type Input = z.infer<typeof projectSchema>;

export const list = () => prisma.project.findMany({ orderBy: { name: "asc" } });
export const create = (data: Input) => prisma.project.create({ data });
export const update = (id: string, data: Input) => prisma.project.update({ where: { id }, data });
export async function remove(id: string) {
  if (await prisma.task.count({ where: { projectId: id } })) {
    throw new HttpError(409, "El proyecto tiene tareas. Elimínalas o muévelas antes.");
  }
  await prisma.project.delete({ where: { id } });
}
