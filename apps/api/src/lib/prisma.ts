import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("Falta DATABASE_URL en apps/api/.env");

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});
