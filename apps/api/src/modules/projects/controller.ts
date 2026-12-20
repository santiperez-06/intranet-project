import { projectSchema } from "@intranet/shared";
import type { RequestHandler } from "express";
import * as service from "./service.js";

export const list: RequestHandler = async (_req, res) => {
  res.json(await service.list());
};
export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await service.create(projectSchema.parse(req.body)));
};
export const update: RequestHandler = async (req, res) => {
  res.json(await service.update(String(req.params.id), projectSchema.parse(req.body)));
};
export const remove: RequestHandler = async (req, res) => {
  await service.remove(String(req.params.id));
  res.status(204).end();
};
