import 'dotenv/config';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import pg from 'pg';
import request from 'supertest';
import { beforeAll, afterAll, it, expect, describe, vi } from 'vitest';
import { createPrismaClient } from '../src/database/client.js';
import { createApp } from '../src/app.js';
import { retrieve } from '../src/ai/rag.js';
import { runFinancialTool } from '../src/ai/tools.js';
const url = process.env.TEST_DATABASE_URL;
const schema = 'ai_test_' + randomUUID().replaceAll('-', '');
describe.runIf(Boolean(url))(
  'IA com PostgreSQL isolado e provedor mock',
  () => {
    let pool: pg.Pool,
      db: ReturnType<typeof createPrismaClient>,
      app: ReturnType<typeof createApp>;
    const provider = {
      embeddingModel: 'fixture',
      embed: vi.fn(async (input: string[]) => input.map(() => [1, 0])),
      chat: vi.fn(async () => ({
        role: 'assistant' as const,
        content: 'Resposta sintética de teste.',
      })),
    };
    beforeAll(async () => {
      if (
        !url ||
        !new URL(url).pathname.includes('test') ||
        new URL(url).pathname ===
          new URL(process.env.DATABASE_URL || url).pathname
      )
        throw new Error('Banco dedicado de testes obrigatório.');
      pool = new pg.Pool({ connectionString: url });
      await pool.query(`CREATE SCHEMA "${schema}"`);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SET LOCAL search_path TO "${schema}"`);
        for (const folder of (await readdir('prisma/migrations')).sort()) {
          if (folder === 'migration_lock.toml') continue;
          const sql = (
            await readFile(
              'prisma/migrations/' + folder + '/migration.sql',
              'utf8',
            )
          ).replace('CREATE SCHEMA IF NOT EXISTS "public";', '');
          await client.query(sql);
        }
        await client.query('COMMIT');
      } finally {
        client.release();
      }
      const connection = new URL(url);
      connection.searchParams.set('options', '-c search_path=' + schema);
      db = createPrismaClient(connection.toString(), schema);
      app = createApp({ client: db, aiProvider: provider });
    }, 30000);
    afterAll(async () => {
      await db?.$disconnect();
      if (pool) {
        await pool.query(`DROP SCHEMA "${schema}" CASCADE`);
        await pool.end();
      }
    });
    it('conversas, documentos, tokens e automações isolados por sessão', async () => {
      const origin = 'http://127.0.0.1:5173';
      const a = request.agent(app),
        b = request.agent(app);
      const regA = await a
        .post('/api/auth/register')
        .set('Origin', origin)
        .send({
          name: 'Teste A',
          email: 'ai-a@test.invalid',
          password: 'SyntheticPass-123',
        })
        .expect(201);
      const regB = await b
        .post('/api/auth/register')
        .set('Origin', origin)
        .send({
          name: 'Teste B',
          email: 'ai-b@test.invalid',
          password: 'SyntheticPass-123',
        })
        .expect(201);
      const owner = regA.body.data.user.id;
      const category = await db.category.findFirstOrThrow({
        where: { userId: owner, type: 'expense' },
      });
      await db.transaction.create({
        data: {
          userId: owner,
          categoryId: category.id,
          description: 'Fixture',
          type: 'expense',
          amount: 12.34,
          date: new Date('2026-01-12T00:00:00Z'),
        },
      });
      expect(
        await runFinancialTool(db, owner, 'getFinancialSummary', {
          from: '2026-01-01',
          to: '2026-01-31',
        }),
      ).toMatchObject({ expense: 12.34 });
      expect(
        await runFinancialTool(
          db,
          regB.body.data.user.id,
          'getFinancialSummary',
          { from: '2026-01-01', to: '2026-01-31' },
        ),
      ).toMatchObject({ expense: 0 });
      const csrfA = regA.body.data.csrfToken,
        csrfB = regB.body.data.csrfToken;
      await request(app).get('/api/ai/conversations').expect(401);
      await a
        .post('/api/ai/chat')
        .set('Origin', origin)
        .send({ message: 'Teste' })
        .expect(403);
      const chat = await a
        .post('/api/ai/chat')
        .set('Origin', origin)
        .set('X-CSRF-Token', csrfA)
        .send({ message: 'Olá teste' })
        .expect(200);
      await b
        .get('/api/ai/conversations/' + chat.body.data.conversationId)
        .expect(404);
      expect(
        (await a.get('/api/ai/conversations/' + chat.body.data.conversationId))
          .body.data.messages,
      ).toHaveLength(2);
      const doc = await a
        .post('/api/ai/documents')
        .set('Origin', origin)
        .set('X-CSRF-Token', csrfA)
        .send({
          name: 'a.txt',
          base64: Buffer.from('Texto sintético do documento A').toString(
            'base64',
          ),
        })
        .expect(201);
      await b
        .post('/api/ai/documents')
        .set('Origin', origin)
        .set('X-CSRF-Token', csrfB)
        .send({
          name: 'b.txt',
          base64: Buffer.from('Texto sintético do documento B').toString(
            'base64',
          ),
        })
        .expect(201);
      expect((await a.get('/api/ai/documents')).body.data).toHaveLength(1);
      const sources = await retrieve(db, regA.body.data.user.id, provider, {
        query: 'documento',
      });
      expect(sources).toHaveLength(1);
      expect(sources[0].name).toBe('a.txt');
      await b
        .delete('/api/ai/documents/' + doc.body.data.id)
        .set('Origin', origin)
        .set('X-CSRF-Token', csrfB)
        .expect(404);
      await a
        .delete('/api/ai/documents/' + doc.body.data.id)
        .set('Origin', origin)
        .set('X-CSRF-Token', csrfA)
        .expect(204);
      expect(
        await db.aiChunk.count({ where: { documentId: doc.body.data.id } }),
      ).toBe(0);
      const access = await a
        .post('/api/ai/access-tokens')
        .set('Origin', origin)
        .set('X-CSRF-Token', csrfA)
        .send({})
        .expect(201);
      const bearer = 'Bearer ' + access.body.data.token;
      const mcpUrl = new URL(url!);
      mcpUrl.searchParams.set('options', '-c search_path=' + schema);
      mcpUrl.searchParams.set('schema', schema);
      const mcp = new Client({
        name: 'finantrack-stdio-test',
        version: '1.0.0',
      });
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: ['--import', 'tsx', 'src/ai/mcp.ts'],
        cwd: process.cwd(),
        stderr: 'pipe',
        env: {
          DATABASE_URL: mcpUrl.toString(),
          FT_AI_ACCESS_TOKEN: access.body.data.token,
          PATH: process.env.PATH || '',
          SystemRoot: process.env.SystemRoot || '',
        },
      });
      try {
        await mcp.connect(transport);
        expect((await mcp.listTools()).tools).toHaveLength(8);
        const result = await mcp.callTool({
          name: 'getFinancialSummary',
          arguments: { from: '2026-01-01', to: '2026-01-31' },
        });
        expect(result.isError).not.toBe(true);
        expect(JSON.stringify(result.content)).toContain('12.34');
      } finally {
        await mcp.close();
      }

      await request(app).get('/api/integrations/goals').expect(401);
      await request(app)
        .get('/api/integrations/goals')
        .set('Authorization', bearer)
        .expect(200);
      const report = await request(app)
        .get('/api/integrations/financial-report?from=2026-01-01&to=2026-01-31')
        .set('Authorization', bearer)
        .expect(200);
      expect(report.body.data.income).toBe(0);
      await a
        .delete('/api/ai/access-tokens/' + access.body.data.id)
        .set('Origin', origin)
        .set('X-CSRF-Token', csrfA)
        .expect(204);
      await request(app)
        .get('/api/integrations/goals')
        .set('Authorization', bearer)
        .expect(401);
      expect(await db.aiConversation.count()).toBe(1);
    }, 20000);
  },
);
