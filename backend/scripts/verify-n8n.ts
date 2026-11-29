import 'dotenv/config';
import { randomUUID, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import pg from 'pg';
import { createPrismaClient } from '../src/database/client.js';
import { createApp } from '../src/app.js';
import { tokenHash } from '../src/ai/access.js';
import assert from 'node:assert/strict';
const runtime = await import('../../integrations/n8n/local.mjs');
const url = process.env.TEST_DATABASE_URL;
if (
  !url ||
  !new URL(url).pathname.includes('test') ||
  !['localhost', '127.0.0.1'].includes(new URL(url).hostname)
)
  throw new Error('Banco de testes local obrigatório.');
const pool = new pg.Pool({ connectionString: url });
const schema = 'n8n_test_' + randomUUID().replaceAll('-', '');
let db: ReturnType<typeof createPrismaClient> | undefined;
let server: ReturnType<typeof createServer> | undefined;
try {
  await runtime.localEnvironment();
  await pool.query(`CREATE SCHEMA "${schema}"`);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query(`SET LOCAL search_path TO "${schema}"`);
    for (const dir of (await readdir('prisma/migrations')).sort()) {
      if (dir === 'migration_lock.toml') continue;
      await c.query(
        (
          await readFile('prisma/migrations/' + dir + '/migration.sql', 'utf8')
        ).replace('CREATE SCHEMA IF NOT EXISTS "public";', ''),
      );
    }
    await c.query('COMMIT');
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally {
    c.release();
  }
  const scoped = new URL(url);
  scoped.searchParams.set('options', '-c search_path=' + schema + ',public');
  db = createPrismaClient(scoped.toString(), schema);
  const user = await db.user.create({
    data: { name: 'n8n fixture', email: 'synthetic@n8n.invalid' },
  });
  const category = await db.category.create({
    data: { userId: user.id, name: 'Fixture', type: 'expense' },
  });
  // The workflows use America/Sao_Paulo, which can differ from the UTC day.
  const now = new Date(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()) + 'T12:00:00Z',
  );
  const date = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      Math.max(1, now.getUTCDate() - 1),
    ),
  );
  await db.transaction.create({
    data: {
      userId: user.id,
      categoryId: category.id,
      type: 'expense',
      amount: 85,
      description: 'Synthetic',
      date,
    },
  });
  await db.budget.create({
    data: {
      userId: user.id,
      categoryId: category.id,
      amount: 100,
      month: now.getUTCMonth() + 1,
      year: now.getUTCFullYear(),
    },
  });
  await db.transaction.create({
    data: {
      userId: user.id,
      categoryId: category.id,
      type: 'expense',
      amount: 42,
      description: 'Synthetic previous month',
      date: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15)),
    },
  });
  await db.goal.create({
    data: {
      userId: user.id,
      name: 'Synthetic reserve',
      targetAmount: 500,
      currentAmount: 50,
    },
  });
  const token = randomBytes(32).toString('hex');
  await db.aiAccessToken.create({
    data: {
      userId: user.id,
      tokenHash: tokenHash(token),
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  const hits: { path: string; status: number }[] = [];
  const app = createApp({ client: db });
  server = createServer((req, res) => {
    res.on('finish', () =>
      hits.push({ path: req.url || '', status: res.statusCode }),
    );
    app(req, res);
  });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No HTTP port');
  const credentialsPath = runtime.root + '/.local/validation-credential.json';
  await writeFile(
    credentialsPath,
    JSON.stringify([
      {
        id: 'finantrack-synthetic',
        name: 'FinanTrack synthetic verification',
        type: 'httpBearerAuth',
        data: { token },
      },
    ]),
  );
  await runtime.run(
    ['import:credentials', '--input=' + credentialsPath],
    'import-credentials.log',
  );
  const results = [];
  for (const name of [
    'weekly-report',
    'monthly-summary',
    'budget-alert',
    'goals-followup',
  ]) {
    const workflow = JSON.parse(
      await readFile('../integrations/n8n/' + name + '.json', 'utf8'),
    );
    workflow.id = randomUUID();
    workflow.name = 'VALIDATION - ' + workflow.name;
    workflow.active = false;
    const trigger = workflow.nodes.find(
      (n: { id: string }) => n.id === 'schedule',
    );
    trigger.type = 'n8n-nodes-base.manualTrigger';
    trigger.typeVersion = 1;
    trigger.parameters = {};
    const fetch = workflow.nodes.find((n: { id: string }) => n.id === 'fetch');
    fetch.parameters.url = fetch.parameters.url.replace(
      'http://host.docker.internal:3001',
      'http://127.0.0.1:' + address.port,
    );
    fetch.credentials = {
      httpBearerAuth: {
        id: 'finantrack-synthetic',
        name: 'FinanTrack synthetic verification',
      },
    };
    const file = runtime.root + '/.local/' + name + '-validation.json';
    await writeFile(file, JSON.stringify(workflow));
    await runtime.run(
      ['import:workflow', '--input=' + file],
      name + '-import.log',
    );
    const before = hits.length;
    const output = await runtime.run(
      ['execute', '--id=' + workflow.id],
      name + '-execution.log',
    );
    const marker = '====================================';
    const execution = JSON.parse(
      output.slice(output.indexOf(marker) + marker.length),
    );
    assert.equal(execution.status, 'success');
    assert.equal(execution.finished, true);
    const nodes = execution.data.resultData.runData;
    const data = nodes['Consultar FinanTrack'][0].data.main[0][0].json.data;
    if (name === 'monthly-summary') assert.equal(data.expense, 42);
    if (name === 'weekly-report' && now.getUTCDate() > 1)
      assert.equal(data.expense, 85);
    if (name === 'budget-alert') {
      const alerts = nodes['Somente alertas'][0].data.main[0];
      assert.equal(alerts.length, 1);
      assert.equal(alerts[0].json.alert, 'near');
    }
    if (name === 'goals-followup') {
      assert.equal(data.length, 1);
      assert.equal(data[0].name, 'Synthetic reserve');
      assert.equal(Number(data[0].currentAmount), 50);
    }
    assert.ok(
      hits.length > before && hits.slice(before).some((h) => h.status === 200),
      'Workflow não consultou a API: ' + name,
    );
    results.push({ workflow: name, executed: true, outputValidated: true });
    console.log('Workflow real aprovado:', name);
  }
  await writeFile(
    '../docs/ai/N8N-VALIDATION.json',
    JSON.stringify(
      {
        verifiedAt: new Date().toISOString(),
        syntheticDataOnly: true,
        activeSchedules: false,
        results,
        hits,
      },
      null,
      2,
    ) + '\n',
  );
} finally {
  if (server)
    await new Promise<void>((resolve) => server!.close(() => resolve()));
  await db?.$disconnect();
  await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await pool.end();
}
