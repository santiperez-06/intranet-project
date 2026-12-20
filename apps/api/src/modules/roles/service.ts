import type { roleSchema } from "@intranet/shared";
import type { z } from "zod";
import { prisma } from "../../lib/prisma.js";

type Input = z.infer<typeof roleSchema>;

export const list = () => prisma.accessRole.findMany({ orderBy: { name: "asc" } });
export const create = (data: Input) => prisma.accessRole.create({ data });
export const update = (id: string, data: Input) => prisma.accessRole.update({ where: { id }, data });
// Los usuarios con este rol se quedan sin rol
export const remove = (id: string) => prisma.accessRole.delete({ where: { id } });
