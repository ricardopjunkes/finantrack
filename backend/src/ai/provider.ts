import { z } from 'zod';
import { AppError } from '../utils/AppError.js';
export type Tool = {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};
export type Message = {
  geminiParts?: unknown[];
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_name?: string;
  tool_calls?: {
    function: { name: string; arguments: Record<string, unknown> };
  }[];
};
export interface AIProvider {
  readonly remote?: boolean;
  chat(messages: Message[], tools?: Tool[]): Promise<Message>;
  embed(texts: string[]): Promise<number[][]>;
  readonly embeddingModel: string;
}
const message = z.object({
  role: z.literal('assistant'),
  content: z.string().max(20000),
  tool_calls: z
    .array(
      z.object({
        function: z.object({
          name: z.string().max(100),
          arguments: z.record(z.string(), z.unknown()),
        }),
      }),
    )
    .max(8)
    .optional(),
});
export class OllamaProvider implements AIProvider {
  readonly embeddingModel =
    process.env.AI_EMBEDDING_MODEL || 'nomic-embed-text';
  constructor(private readonly transport: typeof fetch = fetch) {}
  private async call(path: string, body: unknown): Promise<unknown> {
    if (process.env.AI_ENABLED !== 'true')
      throw new AppError(
        503,
        'AI_DISABLED',
        'Ative AI_ENABLED e configure o Ollama local no backend.',
      );
    const base = new URL(process.env.AI_BASE_URL || 'http://127.0.0.1:11434');
    // Provedor inicial deliberadamente local: dados não saem para terceiros.
    if (
      !['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname) ||
      base.protocol !== 'http:'
    )
      throw new AppError(
        503,
        'AI_CONFIG',
        'O provedor inicial aceita somente Ollama em loopback HTTP.',
      );
    try {
      const response = await this.transport(new URL(path, base), {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error('Provider HTTP error');
      const text = await response.text();
      if (text.length > 2_000_000)
        throw new Error('Provider response too large');
      return JSON.parse(text) as unknown;
    } catch {
      throw new AppError(
        503,
        'AI_UNAVAILABLE',
        'O modelo local não respondeu. Confira Ollama e os modelos instalados.',
      );
    }
  }
  async chat(messages: Message[], tools?: Tool[]): Promise<Message> {
    const data = await this.call('/api/chat', {
      model: process.env.AI_MODEL || 'qwen2.5:3b',
      messages,
      tools,
      stream: false,
      ...((process.env.AI_MODEL || '').startsWith('qwen3')
        ? { think: false }
        : {}),
      options: { temperature: 0, num_predict: 1500, num_ctx: 4096 },
    });
    const parsed = z.object({ message }).safeParse(data);
    if (!parsed.success)
      throw new AppError(
        502,
        'AI_RESPONSE',
        'Resposta inválida do modelo local.',
      );
    return parsed.data.message;
  }
  async embed(input: string[]) {
    const result = z
      .object({
        embeddings: z
          .array(z.array(z.number().finite()).min(1).max(4096))
          .max(200),
      })
      .safeParse(
        await this.call('/api/embed', {
          model: this.embeddingModel,
          input,
          truncate: false,
        }),
      );
    if (!result.success || result.data.embeddings.length !== input.length)
      throw new AppError(502, 'AI_RESPONSE', 'Embeddings incompletos.');
    return result.data.embeddings;
  }
}
