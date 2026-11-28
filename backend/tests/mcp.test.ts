import { it, expect, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../src/ai/mcp-server.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
it('MCP real por transporte SDK: discovery, chamada e revogação', async () => {
  const findUnique = vi
    .fn()
    .mockResolvedValue({
      userId: 'owner',
      expiresAt: new Date(Date.now() + 60000),
    });
  const findMany = vi.fn().mockResolvedValue([]);
  const db = {
    aiAccessToken: { findUnique },
    goal: { findMany },
  } as unknown as PrismaClient;
  const server = createMcpServer(db, 'a'.repeat(64));
  const client = new Client({ name: 'test', version: '1.0.0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(a);
    await client.connect(b);
    expect((await client.listTools()).tools).toHaveLength(8);
    const result = await client.callTool({
      name: 'getFinancialGoals',
      arguments: {},
    });
    expect(result.isError).not.toBe(true);
    expect(findMany.mock.calls[0][0].where.userId).toBe('owner');
    findUnique.mockResolvedValueOnce(null);
    expect(
      (await client.callTool({ name: 'getFinancialGoals', arguments: {} }))
        .isError,
    ).toBe(true);
    expect(
      (
        await client.callTool({
          name: 'getFinancialGoals',
          arguments: { userId: 'other' },
        })
      ).isError,
    ).toBe(true);
  } finally {
    await client.close();
    await server.close();
  }
});
