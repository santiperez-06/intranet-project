import { Router } from "express";
import { requireAdmin, requireAuth } from "../../middleware/auth.js";
import * as controller from "./controller.js";

export const roleRoutes = Router();
roleRoutes.use(requireAuth, requireAdmin);
roleRoutes.get("/", controller.list);
roleRoutes.post("/", controller.create);
roleRoutes.put("/:id", controller.update);
roleRoutes.delete("/:id", controller.remove);
