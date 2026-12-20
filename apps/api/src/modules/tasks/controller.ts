import { moveTaskSchema, taskSchema } from "@intranet/shared";
import type { RequestHandler, Response } from "express";
import * as service from "./service.js";

const actor = (res: Response) => service.loadActor(res.locals.user.id);

export const list: RequestHandler = async (_req, res) => {
  res.json(await service.list(await actor(res)));
};
export const options: RequestHandler = async (_req, res) => {
  res.json(await service.options(await actor(res)));
};
export const create: RequestHandler = async (req, res) => {
  await service.create(await actor(res), taskSchema.parse(req.body));
  res.status(204).end();
};
export const update: RequestHandler = async (req, res) => {
  await service.update(await actor(res), String(req.params.id), taskSchema.parse(req.body));
  res.status(204).end();
};
export const remove: RequestHandler = async (req, res) => {
  await service.remove(await actor(res), String(req.params.id));
  res.status(204).end();
};
export const move: RequestHandler = async (req, res) => {
  await service.move(await actor(res), String(req.params.id), moveTaskSchema.parse(req.body));
  res.status(204).end();
};
