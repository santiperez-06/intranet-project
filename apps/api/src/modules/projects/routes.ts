import { Router } from "express";
import { requireAdmin, requireAuth } from "../../middleware/auth.js";
import * as controller from "./controller.js";

export const projectRoutes = Router();
projectRoutes.use(requireAuth, requireAdmin);
projectRoutes.get("/", controller.list);
projectRoutes.post("/", controller.create);
projectRoutes.put("/:id", controller.update);
projectRoutes.delete("/:id", controller.remove);
