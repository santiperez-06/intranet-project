import { toNodeHandler } from "better-auth/node";
import express from "express";
import type { Health } from "@intranet/shared";
import { errorHandler } from "./lib/errors.js";
import { projectRoutes } from "./modules/projects/routes.js";
import { roleRoutes } from "./modules/roles/routes.js";
import { taskRoutes } from "./modules/tasks/routes.js";
import { userRoutes } from "./modules/users/routes.js";
import { auth } from "./lib/auth.js";
import { requireAuth } from "./middleware/auth.js";
import { prisma } from "./lib/prisma.js";

export const app = express();

// El handler de Better Auth va ANTES de express.json()
app.all("/api/auth/{*any}", toNodeHandler(auth));
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: true } satisfies Health);
  } catch (error) {
    console.error(error);
    res.status(503).json({ status: "error", database: false } satisfies Health);
  }
});

app.get("/api/me", requireAuth, (_req, res) => {
  res.json(res.locals.user);
});

app.use("/api/projects", projectRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/roles", roleRoutes);
app.use(errorHandler);
