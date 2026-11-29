# Preparação para produção — FinanTrack AI

> Atualização final — 29/11/2026: produção publicada nas etapas autorizadas; seis migrations aplicadas na branch production sem reset/seed. Proxy, CORS, cadastro/login, finanças e Gemini/RAG passaram com dados sintéticos. O 503 inicial permanece como limitação sem diagnóstico; não foi implementado retry automático. n8n continua desativado em produção. [Estado consolidado e integração com main](ai/MAIN-INTEGRATION.md). Os registros abaixo preservam o histórico das etapas anteriores.


Nenhum push, merge, deploy, contratação ou alteração do banco de produção foi executado. Os testes usaram dados sintéticos. O frontend/backend existentes e a topologia Vercel → Render → Neon foram preservados.

## Validações concluídas

- Gemini real: geração, Function Calling em múltiplas etapas, ferramentas financeiras, embeddings de 768 dimensões, recuperação/RAG e isolamento. Modelo gemini-3.1-flash-lite; gemini-embedding-001. O default antigo retornou 404. [Relatório](ai/GEMINI-REAL-VALIDATION.json).
- Neon: extensão pgvector 0.8.7, TLS com certificado validado, cast Float[]/vector, operador cosseno, filtro por conta e dimensão incompatível. Conexão da branch ai-test fornecida e confirmada pelo usuário. Teste em transação com tabela temporária e rollback, inclusive da extensão caso tenha sido criada. Não aplicou migrations nem alterou registros existentes. [Relatório](ai/NEON-PGVECTOR-VALIDATION.json).
- Interface: conta sintética em schema local descartável; checkboxes inicialmente desmarcados, envio bloqueado sem autorização, resposta Gemini real após autorização. Texto corrigido para indicar provedor remoto. [Captura](screenshots/ai-gemini-consent.jpg). Duas prévias temporárias encerradas e schemas próprios removidos.
- Segurança/dependências: effect atualizado por override pontual 3.22.1 sob @prisma/config; Prisma preservado. typescript-eslint 8.74.0 remove o alerta de minimatch. npm audit completo: zero alertas backend e frontend. Builds, lint, Prisma validate e testes específicos executados; a suíte completa anterior não foi repetida sem necessidade. [Registro](ai/SECURITY-PREPARATION.json).

## Configuração a aplicar somente após autorização de publicação

| Ambiente | Configuração |
|---|---|
| Render | AI_PROVIDER=gemini, AI_ENABLED=true, AI_ALLOW_REMOTE=true, GEMINI_CHAT_MODEL=gemini-3.1-flash-lite, GEMINI_EMBEDDING_MODEL=gemini-embedding-001. GEMINI_API_KEY somente em segredo do serviço. |
| Banco | DATABASE_URL de produção aprovada com pool/TLS; DIRECT_DATABASE_URL direta para administração. NEON_TEST_DATABASE_URL serve exclusivamente ao verificador da branch ai-test e não substitui DATABASE_URL. |
| Vetores | AI_VECTOR_MODE=pgvector somente após ativação autorizada da extensão no banco destino; exact é alternativa existente. Documentos de modelos diferentes não são misturados nem reindexados automaticamente. |
| Vercel | VITE_API_URL=/api, proxy para a API aprovada; FRONTEND_ORIGINS exata no backend, cookies Secure/HttpOnly e CSRF preservados. Nenhuma chave Gemini em variável VITE_*. |
| PC | AI_PROVIDER=ollama continua padrão. A execução dos verificadores habilita Gemini apenas no processo de teste; não troca o provedor da conta pessoal. |

## Gates ainda abertos

1. Free Tier do Gemini confirmado pelo usuário. Manter esse projeto, suas cotas e consentimento remoto; não ativar billing, grounding/caching pago ou fallback para modelo pago.
2. Autorizar separadamente publicação, configurações/SQL de produção e smoke tests hospedados. A validação de branch não substitui cookies/proxy/timeouts reais Vercel/Render.
3. **Não publicar o runtime n8n atual.** npm audit da árvore local isolada 2.49.8 reportou 146 pacotes afetados (30 críticos, 70 altos, 44 moderados, 2 baixos; contagens incluem propagação transitiva, não 146 falhas independentes). O registro npm consultado também aponta 2.49.8 como latest. Não foi aplicado o downgrade incompatível sugerido automaticamente para 1.17.0 nem overrides amplos sem validação. É necessária revisão/correção upstream e revalidação antes de hospedá-lo. O wrapper local agora recusa NODE_ENV=production; esse bloqueio foi testado. Os workflows permanecem inativos, fora das dependências/deploy do FinanTrack.
4. Antes de múltiplas instâncias, externalizar limiter/coordenação de concorrência e definir retenção/backup. Não são garantias globais na implementação atual.

## Credenciais

backend/.env continua ignorado pelo Git. A chave atual foi procurada nos arquivos versionados e bundles do frontend sem ocorrência. Nunca foi impressa. Conexões são lidas diretamente do ambiente; testes Neon não imprimem URL, senha ou corpo bruto de erro. .env.example contém somente exemplos/valores vazios de segredo. Não inclua logs locais, environment.json ou credenciais n8n em exportações.

Referências: [Gemini free tier](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite), [correção Effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw), [Neon pgvector](https://neon.com/docs/extensions/pgvector).

## Primeiro deploy ainda não iniciado
Não existem URLs Render/Vercel. Siga docs/FIRST-DEPLOY.md. Render foi preparado com start npm start, sem migrations automáticas; configuração de IA permanece desabilitada até liberação manual. O dry-run n8n sugere 2.50.3 (tags beta/rc/next), enquanto stable/latest é 2.49.8; houve conflitos de peers. Nenhuma atualização desse runtime foi aplicada, e seu bloqueio de produção foi mantido.
