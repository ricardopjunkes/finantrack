import { describe, it, expect, vi, afterEach } from 'vitest';
import { OllamaProvider, type AIProvider } from '../src/ai/provider.js';
import { runAgent } from '../src/ai/agent.js';
import { period, runFinancialTool } from '../src/ai/tools.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
afterEach(() => vi.unstubAllEnvs());
describe('IA isolada', () => {
  it('bloqueia execução sem configuração', async () => {
    vi.stubEnv('AI_ENABLED', 'false');
    await expect(new OllamaProvider().chat([])).rejects.toMatchObject({
      code: 'AI_DISABLED',
    });
  });
  it('valida resposta e não chama endpoints remotos', async () => {
    vi.stubEnv('AI_ENABLED', 'true');
    vi.stubEnv('AI_BASE_URL', 'https://example.com');
    const mock = vi.fn();
    await expect(new OllamaProvider(mock).chat([])).rejects.toMatchObject({
      code: 'AI_CONFIG',
    });
    expect(mock).not.toHaveBeenCalled();
  });
  it('consome contrato Ollama com mock e trata falhas', async () => {
    vi.stubEnv('AI_ENABLED', 'true');
    const transport = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ message: { role: 'assistant', content: 'Teste' } }),
        ),
      );
    expect((await new OllamaProvider(transport).chat([])).content).toBe(
      'Teste',
    );
    transport.mockRejectedValueOnce(new Error('secret'));
    await expect(new OllamaProvider(transport).chat([])).rejects.toMatchObject({
      code: 'AI_UNAVAILABLE',
    });
  });
  it('impede SQL/identidade/períodos arbitrários', async () => {
    expect(() =>
      period.parse({ from: '2026-01-01', to: '2026-02-01', userId: 'other' }),
    ).toThrow();
    expect(() =>
      period.parse({ from: '2026-02-30', to: '2026-03-01' }),
    ).toThrow();
    await expect(
      runFinancialTool({} as PrismaClient, 'owner', 'DROP TABLE', {}),
    ).rejects.toMatchObject({ code: 'UNKNOWN_TOOL' });
  });
  it('executa ferramenta e devolve resultado ao modelo', async () => {
    const execute = vi.fn().mockResolvedValue({ expense: 123.45 });
    const provider = {
      chat: vi
        .fn()
        .mockResolvedValueOnce({
          role: 'assistant',
          content: '',
          tool_calls: [
            {
              function: {
                name: 'getFinancialSummary',
                arguments: { from: '2026-01-01', to: '2026-01-31' },
              },
            },
          ],
        })
        .mockResolvedValueOnce({
          role: 'assistant',
          content: 'Dados consultados.',
        }),
      embed: vi.fn(),
      embeddingModel: 'mock',
    } satisfies AIProvider;
    const result = await runAgent(provider, [], execute);
    expect(result.evidence[0].result).toEqual({ expense: 123.45 });
    expect(execute).toHaveBeenCalledTimes(1);
  });
  it('limita loops do modelo', async () => {
    const provider = {
      chat: vi
        .fn()
        .mockResolvedValue({
          role: 'assistant',
          content: '',
          tool_calls: [
            { function: { name: 'getFinancialSummary', arguments: {} } },
          ],
        }),
      embed: vi.fn(),
      embeddingModel: 'mock',
    } satisfies AIProvider;
    await expect(
      runAgent(provider, [], async () => ({})),
    ).rejects.toMatchObject({ code: 'AGENT_LIMIT' });
    expect(provider.chat).toHaveBeenCalledTimes(4);
  });
});
