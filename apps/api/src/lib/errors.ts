import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const known: Record<string, [number, string]> = {
    P2002: [409, "Ya existe un registro con ese nombre o email"],
    P2003: [400, "El registro relacionado no existe"],
    P2025: [404, "No encontrado"],
  };
  const [status, message] =
    error instanceof ZodError ? [400, error.issues[0]?.message ?? "Datos no válidos"]
    : error instanceof HttpError ? [error.status, error.message]
    : (known[error?.code] ?? [500, "Error interno"]);
  if (status === 500) console.error(error);
  res.status(status).json({ error: message });
};
