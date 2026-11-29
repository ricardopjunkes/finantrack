# Function Calling

## Conceito e utilidade
O modelo propõe nome e argumentos; o backend decide se são permitidos, valida e executa. O modelo não recebe acesso direto a SQL nem escolhe userId.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/tools.ts](../../backend/src/ai/tools.ts). A suíte usa mocks para decisões determinísticas e verificadores separados para inferência Ollama real. Os testes financeiros usam contas sintéticas, sem dados pessoais. Consulte o relatório de progresso para distinguir o que foi executado de preparação para produção.

Fluxo: tool_calls → Zod → serviço restrito à sessão → JSON → mensagem tool.

### Trecho do código real

```ts
export async function runFinancialTool(
  db: PrismaClient,
  userId: string,
  name: string,
  args: unknown,
) {
  if (!toolNames.includes(name as ToolName))
    throw new AppError(400, 'UNKNOWN_TOOL', 'Ferramenta não permitida.');
  const service = new FinanceService(db, userId);
  if (name === 'getFinancialGoals') {
    toolSchema('getFinancialGoals').parse(args);
    const rows = await service.goals();
    return rows.map((g) => ({
      name: g.name,
```

## Exemplo e exercício
Tente chamar DROP TABLE e adicionar userId a um argumento; observe a rejeição.

## Pergunta de entrevista
Function Calling é execução de código gerado? Não; só funções previamente cadastradas são despachadas.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.
