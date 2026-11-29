import { createRequire } from "node:module";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
const require = createRequire(
  new URL("../../backend/package.json", import.meta.url),
);
const pg = require("pg");
require("dotenv").config({
  path: fileURLToPath(new URL("../../backend/.env", import.meta.url)),
  quiet: true,
});
export const root = path.dirname(fileURLToPath(import.meta.url));
export const cli = path.join(root, ".runtime/node_modules/n8n/bin/n8n");
export async function localEnvironment() {
  if (process.env.NODE_ENV === "production")
    throw new Error(
      "Runtime n8n local bloqueado em produção: existem alertas de dependências pendentes.",
    );
  const folder = path.join(root, ".local");
  await mkdir(folder, { recursive: true });
  const filename = path.join(folder, "environment.json");
  try {
    return JSON.parse(await readFile(filename, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const connection = process.env.TEST_DATABASE_URL;
  if (!connection)
    throw new Error(
      "Configure TEST_DATABASE_URL local para a instância n8n de desenvolvimento.",
    );
  const url = new URL(connection);
  if (
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    !url.pathname.includes("test")
  )
    throw new Error("n8n local deve usar banco local dedicado de testes.");
  const pool = new pg.Pool({ connectionString: connection });
  try {
    await pool.query("CREATE SCHEMA IF NOT EXISTS finantrack_n8n_local");
  } finally {
    await pool.end();
  }
  const settings = {
    DB_TYPE: "postgresdb",
    DB_POSTGRESDB_HOST: url.hostname,
    DB_POSTGRESDB_PORT: url.port || "5432",
    DB_POSTGRESDB_DATABASE: url.pathname.slice(1),
    DB_POSTGRESDB_USER: decodeURIComponent(url.username),
    DB_POSTGRESDB_PASSWORD: decodeURIComponent(url.password),
    DB_POSTGRESDB_SCHEMA: "finantrack_n8n_local",
    N8N_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
    N8N_USER_FOLDER: folder,
    N8N_HOST: "127.0.0.1",
    N8N_LISTEN_ADDRESS: "127.0.0.1",
    N8N_PORT: "5678",
    N8N_PROTOCOL: "http",
    N8N_SECURE_COOKIE: "false",
    N8N_DIAGNOSTICS_ENABLED: "false",
    N8N_PERSONALIZATION_ENABLED: "false",
    N8N_VERSION_NOTIFICATIONS_ENABLED: "false",
    N8N_TEMPLATES_ENABLED: "false",
    N8N_COMMUNITY_PACKAGES_ENABLED: "false",
    N8N_BLOCK_ENV_ACCESS_IN_NODE: "true",
    EXECUTIONS_DATA_SAVE_ON_ERROR: "none",
    EXECUTIONS_DATA_SAVE_ON_SUCCESS: "none",
    EXECUTIONS_DATA_SAVE_ON_PROGRESS: "false",
    GENERIC_TIMEZONE: "America/Sao_Paulo",
  };
  await writeFile(filename, JSON.stringify(settings));
  return settings;
}
export async function run(args, logName, interactive = false) {
  const settings = await localEnvironment();
  return new Promise((resolve, reject) => {
    const processChild = spawn(process.execPath, [cli, ...args], {
      env: { ...process.env, ...settings },
      cwd: root,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    processChild.stdout.on("data", (x) => {
      if (interactive) process.stdout.write(x);
      else output += x;
    });
    processChild.stderr.on("data", (x) => {
      if (interactive) process.stderr.write(x);
      else output += x;
    });
    processChild.on("error", reject);
    processChild.on("close", async (code) => {
      if (logName) await writeFile(path.join(root, ".local", logName), output);
      if (code !== 0)
        reject(
          new Error(
            "Comando n8n falhou; consulte o log local protegido: " + logName,
          ),
        );
      else resolve(output);
    });
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await run(process.argv.slice(2), "n8n-command.log", true);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
