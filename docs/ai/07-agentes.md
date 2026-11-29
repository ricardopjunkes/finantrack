# Agentes limitados

## Conceito e utilidade
Um agente alterna decisão e observação em múltiplas etapas. Aqui não há framework: loop explícito, quatro chamadas, oito ferramentas, concorrência e quota. Não faz movimentações.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/agent.ts](../../backend/src/ai/agent.ts). A suíte usa mocks para decisões determinísticas e verificadores separados para inferência Ollama real. Os testes financeiros usam contas sintéticas, sem dados pessoais. Consulte o relatório de progresso para distinguir o que foi executado de preparação para produção.

Fluxo: Decidir → consultar → observar → decidir novamente → responder ou interromper por limite.

### Trecho do código real

```ts
export async function runAgent(
  provider: AIProvider,
  messages: Message[],
  execute: (name: string, args: unknown) => Promise<unknown>,
  tools: Tool[] = financialTools,
) {
  const evidence: { tool: string; result: unknown }[] = [];
  const start = Date.now();
  for (let step = 0; step < 4; step++) {
    if (Date.now() - start > 90000)
      throw new AppError(
        504,
        'AGENT_TIMEOUT',
        'Tempo total excedido. Restrinja a pergunta.',
```

## Exemplo e exercício
Faça um mock pedir ferramenta para sempre e confira o erro AGENT_LIMIT.

## Pergunta de entrevista
Por que limitar etapas? Evita loops e consumo sem controle. Limites são por processo; escala exige coordenação compartilhada.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.
