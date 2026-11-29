import 'dotenv/config';
import pg from 'pg';
import { spawnSync } from 'node:child_process';
const connection = process.env.TEST_DATABASE_URL;
if (
  !connection ||
  !new URL(connection).pathname.includes('test') ||
  !['127.0.0.1', 'localhost'].includes(new URL(connection).hostname)
)
  throw new Error(
    'Somente banco local de testes é permitido por este verificador.',
  );
const pool = new pg.Pool({ connectionString: connection });
try {
  const result = await pool.query(
    "SELECT extversion FROM pg_extension WHERE extname='vector'",
  );
  if (!result.rowCount)
    throw new Error(
      'Instale e habilite pgvector no banco de testes antes de executar. Nenhuma extensão foi ativada automaticamente.',
    );
  console.log('pgvector instalado:', result.rows[0].extversion);
} finally {
  await pool.end();
}
const result = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', 'run', 'tests/ai.database.test.ts'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      RUN_OLLAMA_REAL: 'true',
      AI_VECTOR_MODE: 'pgvector',
    },
    windowsHide: true,
  },
);
process.exitCode = result.status ?? 1;
