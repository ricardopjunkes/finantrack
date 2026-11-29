# Automações com n8n

## Conceito e utilidade
Workflows agendam consultas a endpoints read-only. Os quatro fluxos foram executados manualmente no n8n 2.49.8 local, com API/PostgreSQL reais e dados sintéticos. Agendamentos permanecem inativos. Tokens são opt-in, expiram em sete dias e são revogáveis. Instalação e reprodução: [guia n8n](../../integrations/n8n/README.md).

## Implementação no FinanTrack
Arquivo: [backend/src/ai/integrations.ts](../../backend/src/ai/integrations.ts). A suíte usa mocks para decisões determinísticas e verificadores separados para inferência Ollama real. Os testes financeiros usam contas sintéticas, sem dados pessoais. Consulte o relatório de progresso para distinguir o que foi executado de preparação para produção.

Fluxo: Schedule Trigger → HTTP Request autenticado → JSON/filtragem de orçamento. Sem envio a terceiros.

### Trecho do código real

```ts
export function integrationRoutes(db: PrismaClient) {
  const router = Router();
  router.use(async (req, res, next) => {
    res.locals.aiOwner = await accessOwner(
      db,
      (req.get('Authorization') || '').replace(/^Bearer /, ''),
    );
    next();
  });
  router.use(
    rateLimit({
      windowMs: 60000,
      limit: 10,
      keyGenerator: (_req, res) => String(res.locals.aiOwner),
```

## Exemplo e exercício
Importe budget-alert.json, selecione Bearer Auth e rode manualmente antes de ativar.

## Pergunta de entrevista
Quem define a conta? O hash do token mapeia ao usuário; o workflow não escolhe userId.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.


## Evolução da implementação
Consulte [configuração híbrida](11-cloud-and-deployment.md) e o relatório de progresso para a distinção entre caminhos realmente executados e testes com mocks. Gemini utiliza namespace próprio para embeddings e exige consentimento antes de transferir dados. As ferramentas financeiras e o isolamento por usuário permanecem compartilhados. Os scripts verify:pdf, verify:pgvector e verify:n8n permitem reproduzir as verificações adicionais em ambientes locais isolados.
