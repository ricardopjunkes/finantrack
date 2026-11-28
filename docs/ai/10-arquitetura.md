# Arquitetura e segurança

## Conceito e utilidade
Preservamos React, Express, Prisma, PostgreSQL e os cálculos existentes. Novas migrations são aditivas e só devem ser aplicadas no ambiente autorizado. Não há deploy definitivo.

## Implementação no FinanTrack
Arquivo: [backend/src/app.ts](../../backend/src/app.ts). É código implementado; a geração real depende de Ollama e modelos locais instalados. Testes automatizados usam dados sintéticos e mocks, sem finanças reais.

Fluxo: UI → cookie/CSRF → Express → agente/provedor + ferramentas/RAG → Prisma/PostgreSQL. MCP e n8n compartilham ferramentas e tokens restritos.

### Trecho do código real

```ts
    app.use('/api/ai', auth.requireSession, aiRoutes(client, aiProvider));
    app.use('/api', auth.requireSession, financeRoutes(client));
  } else if (repository)
    app.use(
      '/api/transactions',
      transactionRoutes(new TransactionService(repository)),
    );
  app.use((_req, _res, next) =>
    next(new AppError(404, 'NOT_FOUND', 'Rota não encontrada.')),
  );
  app.use(errorHandler);
  return app;
}

```

## Exemplo e exercício
Desenhe os limites de confiança e identifique onde aplicar uma política de retenção de conversas.

## Pergunta de entrevista
Por que separar provedor e ferramentas? Para testar decisões com mocks e trocar o modelo sem dar a ele autoridade sobre o banco.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.
