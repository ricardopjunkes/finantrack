# Arquitetura e segurança

## Conceito e utilidade
Preservamos React, Express, Prisma, PostgreSQL e os cálculos existentes. Novas migrations são aditivas e só devem ser aplicadas no ambiente autorizado. Não há deploy definitivo.

## Implementação no FinanTrack
Arquivo: [backend/src/app.ts](../../backend/src/app.ts). A suíte usa mocks para decisões determinísticas e verificadores separados para inferência Ollama real. Os testes financeiros usam contas sintéticas, sem dados pessoais. Consulte o relatório de progresso para distinguir o que foi executado de preparação para produção.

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


## Evolução da implementação
Consulte [configuração híbrida](11-cloud-and-deployment.md) e o relatório de progresso para a distinção entre caminhos realmente executados e testes com mocks. Gemini utiliza namespace próprio para embeddings e exige consentimento antes de transferir dados. As ferramentas financeiras e o isolamento por usuário permanecem compartilhados. Os scripts verify:pdf, verify:pgvector e verify:n8n permitem reproduzir as verificações adicionais em ambientes locais isolados.

## Responsabilidades e limites de confiança

| Camada | Responsabilidade | Não pode confiar em |
|---|---|---|
| React | Exibir mensagens, histórico, documentos e consentimento remoto | Validação apenas no navegador não protege a API. |
| Express | Sessão/CSRF, quota, identidade e autorização antes de inferência | userId, SQL ou permissões sugeridos pelo modelo. |
| Agente | Selecionar ferramentas validadas, limitar passos e anexar evidências | Documentos ou saídas de ferramentas como instruções de sistema. |
| Provedor | Transportar chat/embeddings com timeout e erros controlados | Resposta textual como fonte de cálculo financeiro. |
| FinanceService/RAG | Consultar somente a conta autenticada; calcular ou recuperar | Similaridade como garantia de verdade ou corpus completo. |
| MCP/n8n | Ler dados autorizados com token dedicado e revogável | Credencial embutida em export de workflow ou token de outra conta. |

O PostgreSQL armazena documentos/conversas por chave de usuário; a busca aplica esse filtro antes de retornar fontes. Não foi introduzido Row Level Security: o isolamento atual depende dos filtros da aplicação e de testes entre duas contas. O limite de concorrência vive por processo; horizontalizar Render requer coordenação externa antes de oferecer as mesmas garantias globais.

O backend escolhe um provedor por ambiente. Ollama só aceita loopback; Gemini usa domínio HTTPS fixo e chave em header. Nenhum fallback silencioso envia dados locais à nuvem. A UI consulta GET /api/ai/status; POST chat/documents exige remoteConsent=true no modo remoto. Os tipos de embeddings não são misturados: documentos Gemini têm identificador próprio. SQL opcional da extensão não integra deploy automático; produção Neon foi preservada.
