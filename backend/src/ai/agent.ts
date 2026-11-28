import type { AIProvider, Message, Tool } from './provider.js';
import { financialTools } from './tools.js';
import { AppError } from '../utils/AppError.js';
export async function runAgent(
  provider: AIProvider,
  messages: Message[],
  execute: (name: string, args: unknown) => Promise<unknown>,
  tools: Tool[] = financialTools,
) {
  const evidence: { tool: string; result: unknown }[] = [];
  const start = Date.now();
  const deadline = () => {
    if (Date.now() - start > 90000)
      throw new AppError(
        504,
        'AGENT_TIMEOUT',
        'Tempo total excedido. Restrinja a pergunta.',
      );
  };
  for (let step = 0; step < 4; step++) {
    if (Date.now() - start > 90000)
      throw new AppError(
        504,
        'AGENT_TIMEOUT',
        'Tempo total excedido. Restrinja a pergunta.',
      );
    const answer = await provider.chat(messages, tools);
    deadline();
    messages.push(answer);
    if (!answer.tool_calls?.length) {
      if (!answer.content.trim())
        throw new AppError(
          502,
          'AI_EMPTY',
          'O modelo não produziu uma resposta.',
        );
      return {
        content: answer.content,
        evidence,
        execution: {
          modelCalls: step + 1,
          toolCalls: evidence.length,
          durationMs: Date.now() - start,
        },
      };
    }
    for (const call of answer.tool_calls) {
      deadline();
      if (evidence.length >= 8)
        throw new AppError(
          422,
          'AGENT_LIMIT',
          'Limite de oito consultas atingido. Faça uma pergunta mais específica.',
        );
      const result = await execute(call.function.name, call.function.arguments);
      deadline();
      evidence.push({ tool: call.function.name, result });
      messages.push({
        role: 'tool',
        tool_name: call.function.name,
        content: JSON.stringify(result).slice(0, 4000),
      });
    }
  }
  throw new AppError(
    422,
    'AGENT_LIMIT',
    'Limite de quatro chamadas ao modelo atingido.',
  );
}
