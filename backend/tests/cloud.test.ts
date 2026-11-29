import { afterEach, it, expect, vi } from 'vitest';
import {
  GeminiProvider,
  createAIProvider,
  requireRemoteConsent,
} from '../src/ai/cloud.js';
afterEach(() => vi.unstubAllEnvs());
it('mantém Ollama padrão e exige consentimento para nuvem', () => {
  vi.stubEnv('AI_PROVIDER', 'ollama');
  expect(createAIProvider().remote).not.toBe(true);
  expect(() => requireRemoteConsent(new GeminiProvider(), false)).toThrow();
  expect(() => requireRemoteConsent(new GeminiProvider(), true)).not.toThrow();
});
it('não chama nuvem sem chave e autorização administrativa', async () => {
  vi.stubEnv('AI_ENABLED', 'true');
  vi.stubEnv('AI_ALLOW_REMOTE', 'false');
  const mock = vi.fn();
  await expect(new GeminiProvider(mock).chat([])).rejects.toMatchObject({
    code: 'CLOUD_DISABLED',
  });
  expect(mock).not.toHaveBeenCalled();
});
it('converte função Gemini e preserva metadados do modelo', async () => {
  vi.stubEnv('AI_ENABLED', 'true');
  vi.stubEnv('AI_ALLOW_REMOTE', 'true');
  vi.stubEnv('GEMINI_API_KEY', 'mock-secret');
  const transport = vi.fn<typeof fetch>().mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    functionCall: { name: 'getFinancialGoals', args: {} },
                    thoughtSignature: 'synthetic-signature',
                  },
                ],
              },
            },
          ],
        }),
      ),
  );
  const provider = new GeminiProvider(transport);
  const result = await provider.chat([{ role: 'user', content: 'Teste' }]);
  expect(result.tool_calls?.[0].function.name).toBe('getFinancialGoals');
  expect(result.geminiParts?.[0]).toMatchObject({
    thoughtSignature: 'synthetic-signature',
  });
  expect(transport.mock.calls[0][0]).not.toContain('mock-secret');
  await provider.chat([
    { role: 'user', content: 'Teste' },
    result,
    { role: 'tool', tool_name: 'getFinancialGoals', content: '[]' },
  ]);
  const requestBody = JSON.parse(String(transport.mock.calls[1][1]?.body));
  expect(requestBody.contents[1].parts[0].thoughtSignature).toBe(
    'synthetic-signature',
  );
  expect(requestBody.contents[2].parts[0].functionResponse).toEqual({
    name: 'getFinancialGoals',
    response: { result: '[]' },
  });
});
it('identifica embedding Gemini separadamente dos vetores Ollama', async () => {
  vi.stubEnv('AI_ENABLED', 'true');
  vi.stubEnv('AI_ALLOW_REMOTE', 'true');
  vi.stubEnv('GEMINI_API_KEY', 'mock-secret');
  const transport = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ embeddings: [{ values: [1, 0] }] })),
    );
  const provider = new GeminiProvider(transport);
  expect(provider.embeddingModel).toMatch(/^gemini\//);
  expect(await provider.embed(['texto'])).toEqual([[1, 0]]);
});
