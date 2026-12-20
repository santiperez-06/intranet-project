import { auth } from "./lib/auth.js";
import { prisma } from "./lib/prisma.js";

const email = process.env.ADMIN_EMAIL?.toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME ?? "Admin";

if (!email || !password || password.length < 8) {
  throw new Error("Define ADMIN_EMAIL y ADMIN_PASSWORD (8 caracteres o más) en apps/api/.env");
}

if (await prisma.user.findUnique({ where: { email } })) {
  console.log(`El usuario ${email} ya existe; no se ha cambiado nada.`);
} else {
  await auth.api.createUser({ body: { email, password, name, role: "admin" } });
  console.log(`Admin creado: ${email}`);
}
await prisma.$disconnect();
