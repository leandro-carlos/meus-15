import { existsSync } from "node:fs";
import { Pool } from "pg";

if (existsSync(".env")) process.loadEnvFile(".env");
const base = new URL(process.env.TEST_DATABASE_URL ?? "");
if (!base.pathname.endsWith("_test"))
  throw new Error(
    "Os testes de navegador exigem TEST_DATABASE_URL terminada em _test.",
  );
const target = "meus15_browser_test";
const admin = new Pool({ connectionString: base.toString() });
try {
  if (
    !(await admin.query("SELECT 1 FROM pg_database WHERE datname=$1", [target]))
      .rowCount
  )
    await admin.query("CREATE DATABASE meus15_browser_test");
} finally {
  await admin.end();
}
base.pathname = `/${target}`;
process.env.DATABASE_URL = base.toString();
process.env.APP_ORIGIN = "http://localhost:5174";
process.env.PORT = "3002";
process.env.UPLOAD_DIR = ".data/browser-test-uploads";
process.env.NODE_ENV = "test";
const { migrate } = await import("../apps/api/src/db/migrate.js");
const { createOwner } = await import("../apps/api/src/cli/create-owner.js");
const pool = new Pool({ connectionString: base.toString() });
try {
  await migrate(pool);
  const users = (await pool.query("SELECT email FROM users")).rows;
  if (users.some((user) => user.email !== "browser@example.test"))
    throw new Error(
      "O banco de navegador contém uma conta não reconhecida; nenhum dado será apagado.",
    );
  const password =
    process.env.BROWSER_TEST_PASSWORD ?? "Browser-tests-only-15!";
  if (!users.length) await createOwner(pool, "browser@example.test", password);
  const { buildApp } = await import("../apps/api/src/app.js");
  const app = await buildApp({
    pool,
    origin: process.env.APP_ORIGIN,
    storageDir: `${process.cwd()}/.data/browser-test-uploads`,
    secureCookie: false,
  });
  app.addHook("onClose", async () => {
    await pool.end();
  });
  for (const signal of ["SIGTERM", "SIGINT"] as const)
    process.on(signal, () => {
      void app.close();
    });
  await app.listen({ port: 3002, host: "127.0.0.1" });
  console.log("API de testes do navegador pronta em 3002.");
} catch (error) {
  await pool.end();
  throw error;
}
