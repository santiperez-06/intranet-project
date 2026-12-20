export function testDatabaseUrl() {
  if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL en apps/api/.env");
  const url = new URL(process.env.DATABASE_URL);
  if (!url.pathname.endsWith("_test")) url.pathname += "_test";
  return url.toString();
}
