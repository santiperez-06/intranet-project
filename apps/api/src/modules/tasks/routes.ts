import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import * as controller from "./controller.js";

// Los permisos por rol y proyecto se comprueban en el service
export const taskRoutes = Router();
taskRoutes.use(requireAuth);
taskRoutes.get("/", controller.list);
taskRoutes.get("/options", controller.options);
taskRoutes.post("/", controller.create);
taskRoutes.put("/:id", controller.update);
taskRoutes.patch("/:id/move", controller.move);
taskRoutes.delete("/:id", controller.remove);
