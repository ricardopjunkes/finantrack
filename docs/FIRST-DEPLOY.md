# Primeiro deploy gratuito — roteiro manual

Referência histórica do primeiro deploy, agora concluído nas etapas autorizadas. Serviços existentes: https://finantrack-self.vercel.app e https://finantrack-api-z1so.onrender.com. Projeto Neon finantrack; migrations aplicadas na branch production, ai-test preservada para testes; Gemini Free Tier confirmado. Não repita criação de serviços nem reset do banco. Novos merges/deploys exigem autorização. Resultados e limites: [integração com main](ai/MAIN-INTEGRATION.md).

## 1. Revisar a versão que será publicada

Use a versão revisada da branch feature/ai-assistant, sem merge obrigatório na main. As alterações locais precisam chegar ao GitHub antes de um deploy por integração Git; push continua dependendo de autorização separada. Não inclua .env, conexões, tokens ou pastas .local/.runtime.

O n8n **não integra este deploy**. A versão 2.49.8 continua com alertas altos/críticos, dependências fixadas em versões vulneráveis e correções que exigem mudanças de versão/API. Não foi aplicado downgrade forçado nem overrides globais. O wrapper recusa NODE_ENV=production; os workflows continuam inativos.

## 2. Neon: preservar os bancos existentes

1. No projeto finantrack, escolha explicitamente a branch destinada à aplicação. **ai-test continua exclusiva de testes**; não a promova nem sobrescreva a branch principal.
2. Confira Free plan e limites antes de qualquer operação. Para uma base existente, obtenha backup/exportação e revise o histórico de migrations. Não use reset, db push --accept-data-loss, seed ou recriação do banco.
3. Copie a conexão com pool para DATABASE_URL e a direta para DIRECT_DATABASE_URL. Mantenha TLS e nunca envie essas strings no chat ou GitHub.
4. Para a revisão local, crie manualmente backend/.env.production.local, ignorado pelo Git, com somente essas duas conexões. Isso preserva backend/.env e o PostgreSQL local.
5. Dentro de backend, confira o histórico sem aplicar alterações:

```powershell
node --env-file=.env.production.local node_modules/prisma/build/index.js migrate status
```

Se a base tiver tabelas sem histórico Prisma ou houver divergência, pare para analisar baseline; não tente resetar. Depois da revisão e autorização de alteração nessa branch destino, aplique somente as migrations pendentes:

```powershell
node --env-file=.env.production.local node_modules/prisma/build/index.js migrate deploy
```

As seis migrations foram ensaiadas em schema descartável da ai-test com dados financeiros sintéticos preservados e rollback. Isso valida o SQL, mas não substitui revisar o estado da base destino. O código foi preparado para **não executar migrations automaticamente no start**.

O primeiro deploy usa AI_VECTOR_MODE=exact: embeddings reais persistem no PostgreSQL sem exigir instalar extensão na branch destino. pgvector já passou na ai-test. Para ativá-lo na aplicação, execute backend/sql/pgvector.sql nessa branch somente após autorização e então altere AI_VECTOR_MODE para pgvector. Não reimporte nem apague documentos automaticamente.

## 3. Render: backend Free

Após autorizar publicação, crie **Web Service**, conecte o repositório/branch revisada e selecione:

| Campo | Valor |
|---|---|
| Runtime | Node |
| Root Directory | backend |
| Instance Type | Free |
| Build Command | npm ci --include=dev && npm run build |
| Start Command | npm start |
| Health Check | /api/health |
| Auto-Deploy | Off |

Não escolha banco Render, disco persistente, pre-deploy pago, worker ou n8n. Use somente o PostgreSQL Neon existente. O render.yaml registra esses padrões, mas importá-lo/criar o serviço também pode iniciar o primeiro deploy.

Cadastre as variáveis no painel, sem importar indiscriminadamente seu .env local:

| Variável | Valor |
|---|---|
| NODE_VERSION | 24 |
| NODE_ENV | production |
| HOST | 0.0.0.0 |
| TRUST_PROXY_HOPS | 1 |
| COOKIE_CROSS_SITE | false |
| DATABASE_URL | segredo Neon com pool da branch destino aprovada |
| DIRECT_DATABASE_URL | segredo Neon direto da mesma branch |
| FRONTEND_ORIGINS | origem HTTPS exata da Vercel, quando disponível |
| AI_PROVIDER | gemini |
| GEMINI_CHAT_MODEL | gemini-3.1-flash-lite |
| GEMINI_EMBEDDING_MODEL | gemini-embedding-001 |
| GEMINI_API_KEY | segredo do projeto Gemini Free Tier confirmado |
| AI_VECTOR_MODE | exact inicialmente |
| AI_ENABLED | false durante configuração; true após conferir integração |
| AI_ALLOW_REMOTE | false durante configuração; true junto da habilitação autorizada |

Não configure PORT manualmente: Render fornece essa variável. Não envie TEST_DATABASE_URL, SHADOW_DATABASE_URL, NEON_TEST_DATABASE_URL ou tokens pessoais ao serviço.

Se a URL Vercel ainda não existir, FRONTEND_ORIGINS=https://setup.example.invalid serve apenas como bloqueio temporário válido, sem autorizar navegador real. Substitua pela origem real antes do teste de login. Não use wildcard. Após criação autorizada, copie a URL HTTPS efetiva do Render e confira /api/health.

## 4. Vercel: frontend Hobby

Com a URL real Render disponível, prepare o proxy local antes de publicar:

```powershell
cd frontend
node scripts/configure-vercel.mjs https://SUA-URL-REAL.onrender.com
```

O endereço acima é ilustrativo: substitua pela URL que o painel forneceu. O script altera somente vercel.json, sem acessar ou publicar serviços. A alteração precisa estar na versão autorizada que a Vercel receberá; não faça um novo push sem revisão/autorização.

No plano **Hobby**, importe a versão revisada e configure Root Directory=frontend, Framework=Vite, Install=npm ci --include=dev, Build=npm run build, Output=dist, variável VITE_API_URL=/api. Hobby está sujeito às condições de uso pessoal/não comercial: se não se enquadrar, pare antes de contratar qualquer plano.

Não coloque Gemini, DATABASE_URL ou qualquer segredo em VITE_*. Clique Deploy apenas após autorizar a publicação. Copie a origem HTTPS gerada, atualize FRONTEND_ORIGINS no Render e aplique a atualização manual autorizada do backend. Mantenha COOKIE_CROSS_SITE=false com o proxy /api da Vercel.

## 5. Conferir antes de habilitar IA

1. Verifique /api/health, cadastro/login, sessão após recarregar e logout, numa conta sintética nova.
2. Confira cookies Secure/HttpOnly, CSRF e acesso direto às rotas SPA. Teste duas contas sem cruzamento de dados.
3. No Render, habilite AI_ENABLED=true e AI_ALLOW_REMOTE=true somente após conferir a chave/projeto Free Tier. O usuário ainda precisa consentir na interface antes de chat/upload.
4. Faça uma pergunta sintética e envie um documento sintético pequeno. Confira resposta, fonte e bloqueio sem consentimento. Não use dados pessoais no smoke test.
5. Revise consumo/cotas nos painéis. Não habilite billing, planos pagos, auto-upgrade ou serviços adicionais. Render Free pode suspender por inatividade; avalie o primeiro acesso após suspensão. Não há SLA de disponibilidade nesta configuração gratuita.

Rollback da aplicação: reimplantar a versão anterior autorizada e desabilitar IA, preservando o banco. **Não reverta migrations apagando tabelas ou dados.** Backup/restauração exige plano específico aprovado. Se qualquer painel exigir plano pago, interrompa.

Fontes: [Render Free](https://render.com/docs/free), [Blueprint](https://render.com/docs/blueprint-spec), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [proxy Vercel](https://vercel.com/docs/routing/rewrites), [Neon Free](https://neon.com/docs/introduction/plans), [Gemini preços](https://aistudio.google.com/docs/pricing).
