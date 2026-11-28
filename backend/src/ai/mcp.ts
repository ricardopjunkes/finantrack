import 'dotenv/config';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createPrismaClient } from '../database/client.js';
import { createMcpServer } from './mcp-server.js';
import { accessOwner } from './access.js';
const url = process.env.DATABASE_URL,
  token = process.env.FT_AI_ACCESS_TOKEN;
if (!url || !token)
  throw new Error(
    'Configure DATABASE_URL e FT_AI_ACCESS_TOKEN no ambiente do processo.',
  );
const db = createPrismaClient(
  url,
  new URL(url).searchParams.get('schema') || 'public',
);
try {
  await accessOwner(db, token);
  await createMcpServer(db, token).connect(new StdioServerTransport());
} catch {
  console.error(
    'MCP não iniciou: confira banco, migrations e token de leitura.',
  );
  await db.$disconnect();
  process.exitCode = 1;
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    void db.$disconnect().then(() => process.exit(0));
  });
