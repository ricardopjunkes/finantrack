# Integração de feature/ai-assistant com main

Revisão em 29/11/2026. Base remota consultada: origin/main em 56c3a3a; versão publicada da feature: f54bcf5. main é ancestral da feature e a simulação git merge-tree terminou sem conflitos. Nenhum merge, push ou deploy foi executado nesta revisão.

## Descrição preparada para revisão

O FinanTrack passa a oferecer assistente por conta, ferramentas financeiras somente leitura, documentos/RAG, Ollama local e Gemini remoto mediante consentimento. Preserva as funcionalidades financeiras existentes. Conversas e vetores são persistidos no PostgreSQL, com filtros de usuário; MCP e endpoints n8n usam tokens dedicados de leitura.

Em produção, o proxy Vercel → Render, CORS, cadastro/login/logout, cookies seguros, CSRF, transações, dashboard, metas e orçamento passaram com uma conta sintética. Gemini respondeu, executou getFinancialSummary e getFinancialGoals e recuperou informação exclusiva de um PDF sintético com fonte anexada. Os registros financeiros e documentos desses testes foram removidos; seus históricos de chat permanecem na conta de teste. Evidências: [smoke](PRODUCTION-SMOKE-VALIDATION.json), [Gemini](PRODUCTION-GEMINI-VALIDATION.json) e [captura](../screenshots/production-assistant-ready.jpg).

As seis migrations já foram aplicadas na branch production do Neon após autorização e validadas, sem reset/seed. O ensaio na ai-test preservou dados financeiros sintéticos e foi revertido. O start Render executa somente npm start: o merge não deve reaplicar SQL por conta própria.

## Limitações e decisão de merge

- **503 conhecido:** a primeira consulta RAG retornou HTTP 503/CLOUD_UNAVAILABLE da aplicação; uma repetição manual curta passou. A causa não foi determinada. O adaptador converte falhas HTTP, rede, timeout e respostas inválidas no mesmo erro; isso não prova que o Google retornou HTTP 503. A investigação foi adiada por solicitação do usuário. Nenhum retry automático foi implementado.
- **n8n excluído da produção:** runtime isolado com alertas altos/críticos, wrapper bloqueado com NODE_ENV=production e workflows inativos. Não integra o pacote/deploy do backend. Atualização sugerida para 2.50.3 é beta/rc e apresentou conflitos de peers; não aplicada.
- **Uso público:** autenticação, sessão/CSRF e consentimento continuam obrigatórios. Limites atuais: 20 requisições IA/minuto por conta; 30 mensagens concluídas/24h por conta; um chat por conta e quatro chats simultâneos por processo; uploads têm controle separado, até quatro simultâneos por processo. Agente: quatro chamadas de modelo/oito ferramentas; provedor: timeout de 30 segundos por chamada. A verificação de 90 segundos do agente ocorre entre operações, sem cancelar uma operação em andamento.
- Falhas não consomem a quota diária de mensagens concluídas. Limites por conta não constituem orçamento global do projeto Gemini nem impedem uso por várias contas. Rate limiter/concorrência são locais ao processo; quotas Gemini continuam externas. O Free Tier foi confirmado pelo usuário, sem plano pago ou fallback automático. Não foram alterados limites nem adicionados mecanismos nesta etapa.
- Upload: até 1 MB/50 mil caracteres e 200 chunks persistidos por conta. Produção usa busca exact; pgvector foi validado localmente e na ai-test, sem ativação automática na branch production. Não há OCR nem retenção automática de histórico.

Não há conflito Git identificado. A aceitação dessas limitações e a autorização do merge permanecem decisões do usuário; checks/proteções exigidos pelo GitHub não foram consultados por acesso administrativo.

## Procedimento quando autorizado

1. Abrir/revisar PR da feature para main com esta descrição e as evidências. Atualizar referências e repetir a checagem de conflitos se main mudar.
2. Conferir os gatilhos Git da Vercel antes de qualquer push/merge: eles podem gerar deployments. Render permanece com Auto-Deploy Off. Merge não é autorização implícita para publicação.
3. Após autorização explícita de merge, integrar a versão revisada sem incluir arquivos locais de credenciais, fixtures privadas ou os arquivos StreamElements alheios à tarefa.
4. Somente com autorização de publicação, ajustar o acompanhamento de branch na Vercel/Render e publicar. Preservar conexões e dados Neon; não executar reset/seed nem migrações reversas destrutivas.

Nesta etapa houve somente documentação e registro dos testes já realizados. Não foram repetidos testes funcionais nem modificados código, dependências, quotas ou banco.

## Proteção para a integração autorizada
Antes do push/fast-forward autorizado em 29/11/2026, git.deploymentEnabled=false foi incluído em frontend/vercel.json para impedir deployments automáticos Git na Vercel. Root Directory permanece frontend; a feature é preservada e nenhum acompanhamento de branch dos serviços foi trocado. Render mantém Auto-Deploy Off. Novas publicações são manuais e exigem autorização.
