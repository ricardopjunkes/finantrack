# FinanTrack AI — estado real

Fase 1: auditoria, PRD e arquitetura concluídos. Referência: 64 testes backend e 32 frontend; builds aprovados. Branch feature/ai-assistant. Ollama e pgvector não detectados localmente. Nenhuma credencial paga solicitada, nenhum deploy ou mudança em banco de produção.
Fase 2: provedor Ollama substituível, chat persistido e UI implementados. Builds aprovados; 64 testes backend e 32 frontend aprovados. Geração real não executada: Ollama/modelos ausentes. Auditoria aponta alertas altos na cadeia Prisma/effect já existente; não aplicada sugestão de downgrade incompatível.
Fase 3: oito ferramentas financeiras somente leitura e function calling implementados. 70 testes backend e 32 frontend aprovados; builds aprovados. Testes de IA usam mocks, nunca dados reais.
