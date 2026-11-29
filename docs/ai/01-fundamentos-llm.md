# Fundamentos de LLMs

## Conceito e utilidade
Um LLM prevê sequências de tokens a partir do contexto. Não é uma calculadora nem um banco. Temperatura baixa reduz variação, mas não prova correção.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/provider.ts](../../backend/src/ai/provider.ts). A suíte usa mocks para decisões determinísticas e verificadores separados para inferência Ollama real. Os testes financeiros usam contas sintéticas, sem dados pessoais. Consulte o relatório de progresso para distinguir o que foi executado de preparação para produção.

Fluxo: Pergunta → mensagens → modelo → texto ou tool_calls.

### Trecho do código real

```ts
  async chat(messages: Message[], tools?: Tool[]): Promise<Message> {
    const data = await this.call('/api/chat', {
      model: process.env.AI_MODEL || 'qwen3:8b',
      messages,
      tools,
      stream: false,
      options: { temperature: 0, num_predict: 1500, num_ctx: 16384 },
    });
    const parsed = z.object({ message }).safeParse(data);
    if (!parsed.success)
      throw new AppError(
        502,
        'AI_RESPONSE',
        'Resposta inválida do modelo local.',
```

## Exemplo e exercício
Explique por que uma resposta convincente pode estar errada.

## Pergunta de entrevista
Como evitar valores inventados? Ferramentas calculam e a interface mostra evidências, sem garantir ausência de alucinação.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.
