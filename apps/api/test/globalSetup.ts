import { execSync } from "node:child_process";
import pg from "pg";
import { testDatabaseUrl } from "./testDatabase";

export default async function prepareTestDatabase() {
  const testUrl = new URL(testDatabaseUrl());
  const databaseName = testUrl.pathname.slice(1);
  const serverUrl = new URL(testUrl);
  serverUrl.pathname = "/postgres";

  const client = new pg.Client({ connectionString: serverUrl.toString() });
  await client.connect();
  const exists = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [databaseName]);
  if (!exists.rowCount) await client.query(`CREATE DATABASE "${databaseName}"`);
  await client.end();

  execSync("pnpm exec prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
  });
}
