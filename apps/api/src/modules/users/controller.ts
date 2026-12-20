import { createUserSchema, updateUserSchema } from "@intranet/shared";
import type { RequestHandler } from "express";
import * as service from "./service.js";

export const list: RequestHandler = async (_req, res) => {
  res.json(await service.list());
};
export const create: RequestHandler = async (req, res) => {
  await service.create(createUserSchema.parse(req.body));
  res.status(204).end();
};
export const update: RequestHandler = async (req, res) => {
  await service.update(String(req.params.id), res.locals.user.id, updateUserSchema.parse(req.body));
  res.status(204).end();
};
