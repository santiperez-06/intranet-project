import "dotenv/config";
import { defineConfig } from "vitest/config";
import { testDatabaseUrl } from "./test/testDatabase";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    globalSetup: "./test/globalSetup.ts",
    fileParallelism: false,
    testTimeout: 20000,
    env: {
      DATABASE_URL: testDatabaseUrl(),
      BETTER_AUTH_SECRET: "clave-secreta-solo-para-pruebas-0123456789",
      BETTER_AUTH_URL: "http://localhost:5173",
    },
  },
});
