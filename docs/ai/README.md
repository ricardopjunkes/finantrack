# Trilha de estudo FinanTrack AI

Leia os guias na ordem e acompanhe os arquivos reais indicados em cada capítulo. Cada guia apresenta conceito, fluxo do projeto, trecho de código, exercício e pergunta de entrevista.

| Guia | Objetivo | Exercício de validação |
|---|---|---|
| [01 — LLM](01-fundamentos-llm.md) | Entender tokens, contexto e limites | Comparar resposta livre e resposta apoiada por ferramenta. |
| [02 — API](02-integracao-api-ia.md) | Separar contrato e provedor | Comparar Ollama e Gemini sem expor chave ao navegador. |
| [03 — Prompts](03-prompt-engineering.md) | Distinguir instrução e evidência | Colocar instrução adversária num documento sintético e avaliar a resposta. |
| [04 — Embeddings](04-embeddings.md) | Entender modelo, dimensão e similaridade | Gerar vetores reais e comparar textos relacionados e distintos. |
| [05 — RAG](05-rag.md) | Extrair, segmentar, recuperar e citar | Executar verify:pdf e verificar que outra conta não recupera o documento. |
| [06 — Function Calling](06-function-calling.md) | Validar argumentos e resultados | Enviar argumento inválido e confirmar que não chega ao FinanceService. |
| [07 — Agentes](07-agentes.md) | Controlar ferramentas, custo e passos | Forçar chamadas repetidas e observar o limite do agente. |
| [08 — MCP](08-mcp.md) | Separar protocolo e autorização | Listar ferramentas via stdio e verificar rejeição de token revogado. |
| [09 — n8n](09-automacoes-n8n.md) | Orquestrar consultas autenticadas | Executar verify:n8n e conferir alerta de 85%, sem ativar schedules. |
| [10 — Arquitetura](10-arquitetura.md) | Mapear responsabilidades e isolamento | Desenhar limites de confiança e a passagem da identidade do usuário. |

Complemento: [11 — nuvem, gratuidade e deploy](11-cloud-and-deployment.md). O [PRD](../PRD-FINANTRACK-AI.md) explica problema, escopo, aceitação e riscos; o [relatório](../AI-IMPLEMENTATION-STATUS.md) separa resultados reais de pendências.

Mocks verificam contratos e falhas previsíveis. Os relatórios JSON de Ollama, PDF, pgvector e n8n registram execuções locais reais; não comprovam disponibilidade na nuvem nem eliminam alucinações. Nunca use finanças pessoais para exercícios de compartilhamento remoto.
