import 'dotenv/config';
import pg from 'pg';
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const value = process.env.NEON_TEST_DATABASE_URL;
if (!value)
  throw new Error(
    'Configure NEON_TEST_DATABASE_URL da branch ai-test autorizada.',
  );
function connectionUrl(connection) {
  try {
    return new URL(connection);
  } catch {
    throw new Error(
      'Conexão inválida; confira o .env sem divulgar seu conteúdo.',
    );
  }
}
const url = connectionUrl(value);
if (!url.hostname.endsWith('.neon.tech') || url.hostname.includes('-pooler'))
  throw new Error('Use a conexão direta Neon da branch ai-test, com TLS.');
if (
  process.env.DATABASE_URL &&
  url.hostname === connectionUrl(process.env.DATABASE_URL).hostname
)
  throw new Error('A conexão de teste não pode ser a conexão principal.');
url.searchParams.delete('sslmode');
url.searchParams.delete('ssl');
const pool = new pg.Pool({
  connectionString: url.toString(),
  ssl: { rejectUnauthorized: true },
  max: 1,
  connectionTimeoutMillis: 15000,
  statement_timeout: 15000,
});
let client;
try {
  client = await pool.connect();
  await client.query('BEGIN');
  await client.query(
    'CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public',
  );
  const extension = await client.query(
    "SELECT extversion FROM pg_extension WHERE extname='vector'",
  );
  // Rehearse the release SQL against synthetic existing financial data, never public tables.
  const schema = 'release_test_' + randomUUID().replaceAll('-', '');
  await client.query(`CREATE SCHEMA "${schema}"`);
  await client.query(`SET LOCAL search_path TO "${schema}",public`);
  const migrations = (await readdir('prisma/migrations'))
    .filter((n) => n !== 'migration_lock.toml')
    .sort();
  for (const migration of migrations) {
    const sql = (
      await readFile(
        'prisma/migrations/' + migration + '/migration.sql',
        'utf8',
      )
    ).replace('CREATE SCHEMA IF NOT EXISTS "public";', '');
    await client.query(sql);
    if (migration === '202611050003_finance') {
      await client.query(
        `INSERT INTO users(id,name,email,"updatedAt") VALUES('00000000-0000-4000-8000-000000000001','Synthetic release','release@test.invalid',CURRENT_TIMESTAMP)`,
      );
      await client.query(
        "INSERT INTO categories(id,name,type,\"userId\") VALUES('00000000-0000-4000-8000-000000000002','Fixture','expense','00000000-0000-4000-8000-000000000001')",
      );
      await client.query(
        `INSERT INTO transactions(id,type,amount,description,date,"userId","categoryId","updatedAt") VALUES('00000000-0000-4000-8000-000000000003','expense',12.34,'Preserve fixture','2026-01-12','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',CURRENT_TIMESTAMP)`,
      );
    }
  }
  const preserved = await client.query(
    'SELECT count(*)::int AS count,sum(amount)::text AS amount FROM transactions',
  );
  assert.deepEqual(preserved.rows[0], { count: 1, amount: '12.34' });
  // Match the application's Float[] -> vector path; no application rows touched.
  await client.query(
    'CREATE TEMP TABLE ai_vector_validation(owner text, embedding double precision[]) ON COMMIT DROP',
  );
  await client.query(
    "INSERT INTO ai_vector_validation VALUES ('synthetic-a', ARRAY[1.0,0.0,0.0]), ('synthetic-b',ARRAY[1.0,0.0,0.0]), ('synthetic-a',ARRAY[1.0,0.0])",
  );
  const found = await client.query(
    `SELECT owner,1-(embedding::public.vector <=> $1::public.vector) AS score
    FROM ai_vector_validation WHERE owner=$2 AND cardinality(embedding)=3
    ORDER BY embedding::public.vector <=> $1::public.vector LIMIT 4`,
    ['[1,0,0]', 'synthetic-a'],
  );
  assert.equal(found.rowCount, 1);
  assert.equal(found.rows[0].owner, 'synthetic-a');
  assert.ok(found.rows[0].score > 0.999);
  await client.query('ROLLBACK');
  const report = {
    verifiedAt: new Date().toISOString(),
    branch: 'ai-test',
    branchIdentity:
      'connection supplied and branch explicitly confirmed by user',
    extensionVersion: extension.rows[0].extversion,
    tlsVerified: true,
    syntheticDataOnly: true,
    checks: {
      arrayCast: true,
      cosineOperator: true,
      ownerFilter: true,
      dimensionsFilter: true,
      transactionRolledBack: true,
      releaseMigrations: migrations.length,
      existingSyntheticFinancialDataPreserved: true,
    },
    productionUnchanged: true,
  };
  await writeFile(
    '../docs/ai/NEON-PGVECTOR-VALIDATION.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(
    'Neon ai-test: pgvector, TLS, cosseno e filtro por conta aprovados; transação revertida.',
  );
} catch (error) {
  if (client) await client.query('ROLLBACK').catch(() => {});
  console.error(
    'Validação Neon falhou; código:',
    /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'VALIDATION_FAILED',
  );
  process.exitCode = 1;
} finally {
  client?.release();
  await pool.end();
}
