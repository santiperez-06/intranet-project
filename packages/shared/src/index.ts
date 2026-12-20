import { z } from "zod";

export const healthSchema = z.object({
  status: z.enum(["ok", "error"]),
  database: z.boolean(),
});
export type Health = z.infer<typeof healthSchema>;

export const loginSchema = z.object({
  email: z.email("Escribe un email válido"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

export const projectSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(80),
  description: z.string().trim().max(300).default(""),
});

const userFields = {
  name: z.string().trim().min(1, "El nombre es obligatorio").max(80),
  email: z.email("Email no válido").toLowerCase(),
  role: z.enum(["admin", "user"]),
  memberships: z.array(z.object({ projectId: z.string().min(1), accessRoleId: z.string().min(1).nullable() })),
};
export const createUserSchema = z.object({
  ...userFields,
  password: z.string().min(8, "La contraseña necesita 8 caracteres o más").max(128),
});
export const updateUserSchema = z.object({ ...userFields, active: z.boolean() });

export type Project = { id: string; name: string; description: string };
export type Employee = {
  id: string; name: string; email: string;
  role: "admin" | "user"; memberships: { projectId: string; accessRoleId: string | null }[]; active: boolean;
};

export const taskStatuses = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type TaskStatus = (typeof taskStatuses)[number];

export const taskSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(120),
  description: z.string().trim().max(1000).default(""),
  projectId: z.string().min(1, "Elige un proyecto"),
  assigneeId: z.string().min(1, "Elige un empleado"),
  dueDate: z.iso.date().nullable(),
});
export const moveTaskSchema = z.object({
  status: z.enum(taskStatuses),
  beforeId: z.string().nullable(), // null = al final de la columna
});
export type Task = {
  id: string; title: string; description: string; status: TaskStatus;
  projectId: string; projectName: string;
  assigneeId: string; assigneeName: string; dueDate: string | null; canMove: boolean; canEdit: boolean; canAssign: boolean; canDelete: boolean;
};

export const roleSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(50),
  canCreate: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
  canAssign: z.boolean(),
});
export type Role = z.infer<typeof roleSchema> & { id: string };
export type Permissions = Omit<z.infer<typeof roleSchema>, "name">;
export type TaskOptions = {
  projects: { id: string; name: string; permissions: Permissions; members: { id: string; name: string }[] }[];
};
