import { z } from 'zod';
import { AppError } from '../utils/AppError.js';
import {
  OllamaProvider,
  type AIProvider,
  type Message,
  type Tool,
} from './provider.js';
const part = z
  .object({
    text: z.string().optional(),
    functionCall: z
      .object({ name: z.string(), args: z.record(z.string(), z.unknown()) })
      .optional(),
  })
  .passthrough();
export class GeminiProvider implements AIProvider {
  readonly remote = true;
  readonly embeddingModel =
    'gemini/' + (process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001');
  constructor(private readonly transport: typeof fetch = fetch) {}
  private async call(
    model: string,
    method: string,
    body: unknown,
  ): Promise<unknown> {
    if (
      process.env.AI_ENABLED !== 'true' ||
      process.env.AI_ALLOW_REMOTE !== 'true' ||
      !process.env.GEMINI_API_KEY
    )
      throw new AppError(
        503,
        'CLOUD_DISABLED',
        'Configure a chave e autorize explicitamente o provedor remoto no backend.',
      );
    if (!/^[a-zA-Z0-9._-]+$/.test(model))
      throw new AppError(503, 'CLOUD_CONFIG', 'Modelo remoto inválido.');
    try {
      const response = await this.transport(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:${method}`,
        {
          method: 'POST',
          redirect: 'error',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': process.env.GEMINI_API_KEY,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(30000),
        },
      );
      if (!response.ok) throw new Error('Provider error');
      const text = await response.text();
      if (text.length > 2_000_000) throw new Error('Response size');
      return JSON.parse(text) as unknown;
    } catch {
      throw new AppError(
        503,
        'CLOUD_UNAVAILABLE',
        'Provedor remoto indisponível. Confira modelo, cota gratuita e chave.',
      );
    }
  }
  async chat(messages: Message[], tools?: Tool[]): Promise<Message> {
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts:
          m.geminiParts ||
          (m.role === 'tool'
            ? [
                {
                  functionResponse: {
                    name: m.tool_name,
                    response: { result: m.content },
                  },
                },
              ]
            : [
                { text: m.content },
                ...(m.tool_calls || []).map((c) => ({
                  functionCall: {
                    name: c.function.name,
                    args: c.function.arguments,
                  },
                })),
              ]),
      }));
    const merged: typeof contents = [];
    for (const content of contents) {
      const previous = merged[merged.length - 1];
      if (previous?.role === content.role)
        previous.parts.push(...content.parts);
      else merged.push(content);
    }
    const result = z
      .object({
        candidates: z
          .array(z.object({ content: z.object({ parts: z.array(part) }) }))
          .min(1),
      })
      .safeParse(
        await this.call(
          process.env.GEMINI_CHAT_MODEL || 'gemini-3.1-flash-lite',
          'generateContent',
          {
            systemInstruction: {
              parts: [
                {
                  text: messages
                    .filter((m) => m.role === 'system')
                    .map((m) => m.content)
                    .join('\n'),
                },
              ],
            },
            contents: merged,
            ...(tools?.length
              ? {
                  tools: [
                    {
                      functionDeclarations: tools.map((t) => ({
                        name: t.function.name,
                        description: t.function.description,
                        parametersJsonSchema: Object.fromEntries(
                          Object.entries(t.function.parameters).filter(
                            ([key]) => key !== '$schema',
                          ),
                        ),
                      })),
                    },
                  ],
                }
              : {}),
            generationConfig: { temperature: 0, maxOutputTokens: 1500 },
          },
        ),
      );
    if (!result.success)
      throw new AppError(
        502,
        'CLOUD_RESPONSE',
        'Resposta remota inválida ou bloqueada.',
      );
    const parts = result.data.candidates[0].content.parts;
    return {
      role: 'assistant',
      content: parts
        .filter((p) => typeof p.text === 'string' && !p.thought)
        .map((p) => p.text)
        .join('\n'),
      tool_calls: parts.flatMap((p) =>
        p.functionCall
          ? [
              {
                function: {
                  name: p.functionCall.name,
                  arguments: p.functionCall.args,
                },
              },
            ]
          : [],
      ),
      geminiParts: parts,
    };
  }
  async embed(texts: string[]) {
    const model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
    const result = z
      .object({
        embeddings: z.array(
          z.object({ values: z.array(z.number().finite()).min(1).max(4096) }),
        ),
      })
      .safeParse(
        await this.call(model, 'batchEmbedContents', {
          requests: texts.map((text) => ({
            model: 'models/' + model,
            content: { parts: [{ text }] },
            outputDimensionality: 768,
          })),
        }),
      );
    if (!result.success || result.data.embeddings.length !== texts.length)
      throw new AppError(
        502,
        'CLOUD_RESPONSE',
        'Embeddings remotos inválidos.',
      );
    return result.data.embeddings.map((e) => e.values);
  }
}
export function createAIProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER || 'ollama';
  if (provider === 'ollama') return new OllamaProvider();
  if (provider === 'gemini') return new GeminiProvider();
  throw new AppError(
    503,
    'AI_CONFIG',
    'AI_PROVIDER deve ser ollama ou gemini.',
  );
}
export function requireRemoteConsent(provider: AIProvider, consent: unknown) {
  if (provider.remote && consent !== true)
    throw new AppError(
      403,
      'REMOTE_CONSENT',
      'Autorize explicitamente o envio desta consulta/documento ao provedor remoto. A modalidade gratuita pode usar conteúdo para melhorar produtos.',
    );
}
