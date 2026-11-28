import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { toolNames, toolSchema, runFinancialTool } from './tools.js';
import { accessOwner } from './access.js';
export function createMcpServer(db: PrismaClient, token: string) {
  const server = new McpServer({
    name: 'finantrack-readonly',
    version: '1.0.0',
  });
  for (const name of toolNames)
    server.registerTool(
      name,
      {
        description:
          'Consulta financeira somente leitura da conta vinculada ao token.',
        inputSchema: toolSchema(name),
        annotations: { readOnlyHint: true, destructiveHint: false },
      },
      async (args) => {
        try {
          const userId = await accessOwner(db, token);
          const result = await runFinancialTool(db, userId, name, args);
          return { content: [{ type: 'text', text: JSON.stringify(result) }] };
        } catch {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: 'Consulta não autorizada ou parâmetros inválidos. Confira token, período e banco.',
              },
            ],
          };
        }
      },
    );
  return server;
}
