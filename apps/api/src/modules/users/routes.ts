import { Router } from "express";
import { requireAdmin, requireAuth } from "../../middleware/auth.js";
import * as controller from "./controller.js";

export const userRoutes = Router();
userRoutes.use(requireAuth, requireAdmin);
userRoutes.get("/", controller.list);
userRoutes.post("/", controller.create);
userRoutes.put("/:id", controller.update);
