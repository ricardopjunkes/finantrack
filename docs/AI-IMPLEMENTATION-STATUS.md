# FinanTrack AI — estado real

Fase 1: auditoria, PRD e arquitetura concluídos. Referência: 64 testes backend e 32 frontend; builds aprovados. Branch feature/ai-assistant. Ollama e pgvector não detectados localmente. Nenhuma credencial paga solicitada, nenhum deploy ou mudança em banco de produção.
Fase 2: provedor Ollama substituível, chat persistido e UI implementados. Builds aprovados; 64 testes backend e 32 frontend aprovados. Geração real não executada: Ollama/modelos ausentes. Auditoria aponta alertas altos na cadeia Prisma/effect já existente; não aplicada sugestão de downgrade incompatível.
Fase 3: oito ferramentas financeiras somente leitura e function calling implementados. 70 testes backend e 32 frontend aprovados; builds aprovados. Testes de IA usam mocks, nunca dados reais.
Fase 4: upload PDF/TXT/MD, extração PDF em processo filho isolado limitado, chunking, embeddings e busca cosseno implementados. 74 testes backend e 32 frontend; builds aprovados. pgvector opcional por configuração; caminho local usa arrays PostgreSQL, sem simular embeddings. Ollama e pgvector reais ainda pendentes.
Fase 5: agente limitado a quatro chamadas/oito ferramentas, concorrência por conta e global, quota de mensagens e rastros somente com contagens/duração. 74 testes backend e 32 frontend; builds aprovados. Modelo real continua não configurado.
Fase 6: MCP SDK oficial v1.32.2, transporte stdio, oito ferramentas compartilhadas, token dedicado expirável/revogável somente leitura. Discovery e chamada testados com cliente e transporte in-memory oficiais. 75 testes backend e 32 frontend; builds aprovados. Cliente externo stdio ainda não configurado.
Fase 7: endpoints read-only com Bearer dedicado e quatro workflows n8n exportáveis, inativos, sem envio externo. 75 testes backend e 32 frontend; builds aprovados. Workflows não executados em n8n; exigem importação, credencial e validação manual.

## Revisão final
Fase 8: 77 testes backend e 33 frontend aprovados; lint e builds dos dois projetos aprovados. Extração de PDF textual sintético verificada em processo filho separado após falha nativa no worker Windows. MCP verificado também por stdio real com SDK e PostgreSQL de testes. Testes de RAG verificaram persistência, recuperação por cosseno, exclusão em cascata e isolamento entre duas contas; embeddings nesses testes usam mock explícito. Três migrations aditivas aplicadas somente ao PostgreSQL local, após verificar host local. Nenhum banco de produção foi alterado.

Pendências externas: instalar Ollama e baixar os modelos, executar chat e embeddings reais; instalar/ativar pgvector e verificar o caminho opcional (Neon documenta compatibilidade, não provisionado); importar e executar workflows em n8n; conferir visualmente a interface em navegador autenticado. Teste frontend automatizado verifica Markdown seguro e histórico, mas não substitui inspeção visual. Auditoria npm aponta alertas na cadeia Prisma/effect que exigem revisão antes de publicação. Não houve contratação, deploy ou merge.

Para habilitar localmente: instalar Ollama pelo site oficial; executar ollama pull qwen3:8b e ollama pull nomic-embed-text; iniciar Ollama; definir AI_ENABLED=true no backend/.env; iniciar API e frontend pelos comandos do README. Esses downloads consomem disco/RAM e não foram executados automaticamente.


## Validação local com Ollama — 28/11/2026
Ollama 0.40.19 instalado pelo pacote oficial no Windows. Modelos qwen3:8b e nomic-embed-text baixados. GPU RTX 2060 reconhecida com 6 GB de VRAM. Chat real respondeu; embeddings reais produziram dois vetores finitos de 768 dimensões. O agente usando AIProvider real completou duas chamadas ao modelo e uma chamada a ferramenta em aproximadamente 25 segundos, com dados inteiramente sintéticos. Contexto ajustado para 4096 e thinking desativado para esse hardware. Build e lint backend aprovados após o ajuste. backend/.env configurado localmente e não versionado. Nenhum dado financeiro real foi utilizado nessa verificação.

Ainda pendentes: execução de RAG completo com documentos reais escolhidos pelo usuário, pgvector opcional, workflows em n8n e inspeção autenticada da interface. A instalação local não configura esses serviços automaticamente. O Ollama consome RAM/VRAM enquanto carrega modelos; a primeira resposta pode demorar.


## Ollama real: qwen2.5:3b
Validação repetível com npm run verify:ollama --prefix backend. Usa o Ollama instalado, sem mocks do provedor, e exige TEST_DATABASE_URL local, dedicado e diferente do banco da aplicação. Cria e remove somente seu schema temporário; não usa dados financeiros reais. Resultado: comunicação, geração, Function Calling, agente com cálculo de 12,34 em fixture, embeddings de 768 dimensões, recuperação/RAG, consulta HTTP de documentos e isolamento entre duas contas aprovados. Modelo configurado: qwen2.5:3b (Ollama confirmou capacidade tools); qwen3:8b permanece alternativa instalada, sem necessidade de fallback neste teste. Contexto de 4096 prioriza RTX 2060/16 GB. Thinking é desabilitado apenas para qwen3; não é enviado ao qwen2.5.

O modo vetorial continua exact (arrays PostgreSQL/cosseno); pgvector e workflows em uma instância n8n continuam pendentes. Não houve uso de API paga nem alteração de banco de produção. Consulte docs/ai/OLLAMA-REAL-VALIDATION.json para o registro da execução atual.

Observação da validação rigorosa: o qwen2.5:3b devolveu o valor sintético correto e o nome/conteúdo do documento. Omitiu o identificador doc: solicitado no prompt em uma execução. Por isso a aplicação mantém as referências estruturadas das ferramentas nas evidências anexadas pelo backend; não depende só da citação escrita pelo modelo. O teste real verifica nome da fonte e conteúdo, além da consulta isolada.
