# Automações com n8n

## Conceito e utilidade
Workflows agendam consultas a endpoints read-only. São integrações reais preparadas, mas não executadas no n8n nesta entrega. Tokens são opt-in, expirados em sete dias e revogáveis.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/integrations.ts](../../backend/src/ai/integrations.ts). É código implementado; a geração real depende de Ollama e modelos locais instalados. Testes automatizados usam dados sintéticos e mocks, sem finanças reais.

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
