# IA local e nuvem sem contratação automática

## Seleção por ambiente
AI_PROVIDER=ollama é o padrão. O adaptador só acessa loopback HTTP e preserva AI_MODEL/AI_EMBEDDING_MODEL locais. AI_PROVIDER=gemini seleciona o novo adaptador REST do Gemini, sem SDK adicional. Ele usa GEMINI_CHAT_MODEL para geração, Function Calling nativo e GEMINI_EMBEDDING_MODEL para batchEmbedContents. Chave somente no backend, em header, nunca na URL ou frontend. Não segue redirecionamentos e aplica timeout de 30 segundos e validação das respostas.

No Render, configure manualmente AI_PROVIDER=gemini, AI_ENABLED=true, AI_ALLOW_REMOTE=true e GEMINI_API_KEY apenas depois de escolher um projeto gratuito autorizado. O código não cadastra faturamento, não contrata plano e não consegue garantir que uma chave fornecida pertence ao free tier: o administrador deve verificar isso no provedor e manter limites que bloqueiem excedentes. Sem essas variáveis, a chamada remota falha de forma controlada. A publicação autorizada foi concluída e validada com dados sintéticos em 29/11/2026; veja [integração com main](MAIN-INTEGRATION.md).

A interface consulta /api/ai/status. Para geração ou upload remoto, o usuário precisa marcar a autorização: remoteConsent=true é validado no backend antes de acessar o modelo. Histórico e dados das ferramentas podem integrar o contexto. A modalidade gratuita do Google informa uso de conteúdo para melhorar produtos; por isso recomendamos dados sintéticos para portfólio e Ollama para documentos financeiros pessoais. Mudar o modelo não transfere nem reindexa documentos automaticamente.

## Embeddings e migração
Ollama mantém o identificador de embeddings existente para preservar documentos já indexados. Gemini grava gemini/NOME_DO_MODELO: vetores de provedores diferentes não são comparados mesmo que ambos tenham 768 dimensões. Para usar documentos existentes na nuvem, reenvie-os explicitamente após autorizar o compartilhamento. Nenhum documento pessoal foi enviado nesta implementação.

## Alternativas avaliadas (documentação consultada em 28/11/2026)
| Opção | Gratuidade e limites | Adequação ao projeto |
|---|---|---|
| Ollama no PC | Sem API paga; usa RAM, GPU, disco e energia locais | Implementado e validado com qwen2.5:3b e nomic-embed-text. O localhost do PC não é o do Render. |
| Gemini Developer API | Modelos específicos têm free tier com cotas e condições de uso de dados | Validado com gemini-3.1-flash-lite e gemini-embedding-001 reais, Function Calling, RAG e isolamento sintético. Chave privada e consentimento obrigatórios. Faturamento da conta não foi inspecionado. |
| Cloudflare Workers AI | Alocação gratuita limitada; plano pago pode cobrar excedentes | Alternativa viável, requer adaptador próprio e avaliação do modelo/tools. Não implementada nem contratada. |
| OpenRouter :free | Catálogo e limites variam; não usar roteamento auto que possa escolher modelo pago | Alternativa futura; adaptador e contrato de embeddings não implementados. |
| Hugging Face Inference Providers | Créditos, elegibilidade e cobrança variam; documentação atual não garante inferência gratuita permanente | Não adotado como base gratuita garantida. |
| Neon AI Gateway | A skill/documentação requer plano pago e créditos | Excluído por não atender à restrição de custos. |

Fontes oficiais: [Gemini preços](https://ai.google.dev/gemini-api/docs/pricing), [Gemini Function Calling](https://ai.google.dev/gemini-api/docs/function-calling), [Cloudflare preços](https://developers.cloudflare.com/workers-ai/platform/pricing/), [OpenRouter modelos gratuitos](https://openrouter.ai/collections/free-models/), [Hugging Face preços](https://huggingface.co/docs/inference-providers/main/pricing).

## Vercel, Render e Neon
Preservar o proxy Vercel → Express, cookies/CSRF e FRONTEND_ORIGINS exata. Neon oferece PostgreSQL com pgvector; usar DATABASE_URL com pool na aplicação e conexão direta para operações administrativas autorizadas. O SQL opcional backend/sql/pgvector.sql **não** entra nas migrations automáticas: valide primeiro em branch de desenvolvimento Neon. Nenhuma extensão foi criada em produção por esta tarefa.

## Estudo e exercícios
Arquivos: backend/src/ai/cloud.ts, provider.ts, routes.ts; frontend/src/components/AIConsent.tsx; testes cloud.test.ts. Compare os contratos Ollama e Gemini, explique por que preservar metadados de Function Calling, teste bloqueio sem consentimento e discuta quando a gratuidade não atende aos requisitos de privacidade. Diferencie teste de contrato com mock de inferência real.

## Validação complementar
Gemini 2.5 Flash-Lite retornou 404 durante a execução; o default agora é gemini-3.1-flash-lite, com free tier descrito na [tabela oficial](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite). Não há fallback automático entre modelos nem ativação de cobrança. O relatório GEMINI-REAL-VALIDATION.json registra inferência real; NEON-PGVECTOR-VALIDATION.json registra somente a branch ai-test autorizada, com rollback. Checklist e bloqueios atuais: [preparação para produção](../PRODUCTION-AI-READINESS.md).
