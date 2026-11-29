# FinanTrack AI

Aplicação de controle financeiro pessoal para portfólio full-stack: organize movimentações, acompanhe metas e limites e transforme seus registros em uma visão financeira clara.

A implementação local utiliza dados reais do PostgreSQL, isolados por conta autenticada. A preparação de publicação está em `docs/DEPLOYMENT.md`; nenhum deploy ou push foi realizado. Credenciais, domínios e validação do ambiente hospedado permanecem como passos externos.

## Funcionalidades

- Cadastro, login/logout e sessões persistidas com cookies HttpOnly; senhas bcrypt custo 12.
- Perfil com edição de nome e troca de senha, revogando todas as sessões.
- Dashboard mensal: saldo acumulado, receitas, despesas, resultado, taxa de economia e comparação com o mês anterior.
- Quatro gráficos: entradas/saídas, distribuição por categoria, evolução do saldo e evolução mensal de gastos. Estados vazios sem valores fictícios.
- Transações: criar, editar, excluir com confirmação, observações, pesquisa, filtros combinados por categoria/tipo/mês/intervalo, ordenação por data/valor e paginação de 15 linhas na interface.
- Categorias personalizadas com nome, cor e tipo, edição e exclusão quando não estão vinculadas a transações ou orçamentos.
- Metas: valor desejado, prazo opcional, contribuições registradas atomicamente, progresso, edição, conclusão e exclusão com confirmação.
- Orçamentos por categoria/mês/ano: limite único, gastos reais, percentual utilizado e alertas a partir de 80% e 100%.
- Relatórios por mês, ano e intervalo personalizado, resumo, comparação com intervalo anterior de mesma duração, maiores categorias e CSV seguro para planilhas.
- Impressão/Salvar PDF pelo navegador com CSS de impressão, sem bibliotecas extras. O fluxo de impressão depende do navegador; não gera PDF no servidor.
- Responsividade, carregamento, erros, feedback de sucesso, diálogos acessíveis e navegação por teclado.

## Tecnologias

React, TypeScript, Vite, React Router, Recharts, Lucide e CSS no frontend. Node.js, Express 5, Zod, Helmet, bcryptjs, cookie-parser e express-rate-limit na API. Prisma ORM 7.10.1, pg e PostgreSQL 18 para persistência. Vitest, Supertest, JSDOM, ESLint e Prettier para qualidade.

## Arquitetura e estrutura

```text
frontend/src/
  components/   Layout, cards, diálogos e gráficos reutilizáveis
  pages/        Dashboard, transações, categorias, metas, orçamentos,
                relatórios, autenticação e perfil
  hooks/        Sessão, transações compartilhadas e categorias
  services/     HTTP, CSRF em memória, exportação e backup legado
  types/        Contratos de apresentação
  utils/        Datas, BRL, filtros e cálculos em centavos
backend/
  src/routes/        HTTP e validação de entrada
  src/controllers/   Respostas das transações
  src/services/      Autenticação e regras financeiras
  src/repositories/  Persistência de transações via Prisma
  src/database/      Cliente Prisma
  src/schemas/       Validação Zod
  src/middlewares/   Erros padronizados
  prisma/            Modelos, seed e migrations versionadas
  tests/             HTTP, PostgreSQL real e CSV
  scripts/           Instância local e executor de testes do banco
```

Fluxo: página React → serviço HTTP com cookie/CSRF → validação e sessão Express → service → repository/Prisma → PostgreSQL. O servidor obtém o proprietário pela sessão, nunca pelo userId enviado no corpo.

O servidor real exige PostgreSQL e autenticação. O repository em memória é utilizado somente nos testes unitários HTTP; não é um fallback para falhas do banco. O frontend não mantém uma segunda fonte de verdade no localStorage.

## Pré-requisitos e instalação

Node.js 22.12+ ou 24 LTS, npm e PostgreSQL. No Windows, o helper usa a instalação em `C:\Program Files\PostgreSQL\18\bin` e mantém uma instância exclusiva do projeto na porta 55432.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
npm run db:local:setup --prefix backend
npm run db:deploy --prefix backend
npm run dev --prefix backend
```

Em outro terminal:

```powershell
npm run dev --prefix frontend
```

Abra http://127.0.0.1:5173/register. Crie sua própria conta; não existe senha padrão. O cadastro cria somente categorias iniciais, sem transações fictícias.

Nas próximas execuções, use `npm run db:local:start --prefix backend` antes de iniciar a API. `db:local:stop` e `db:local:status` controlam somente a instância do projeto. O diretório `backend/.local-postgres/data` contém os registros persistidos: reiniciar os processos não os apaga.

Para uma instalação em outro caminho:

```powershell
cd backend
powershell -NoProfile -File scripts/database-local.ps1 -Action setup -PostgresBin 'D:\PostgreSQL\bin'
```

Em outro sistema operacional, use PostgreSQL instalado ou hospedado e configure as URLs diretamente em `.env`; o restante da aplicação é Node.js e não depende do helper Windows.

## Ambiente

O setup gera senhas aleatórias e conexões em `backend/.env`, sem sobrescrever variáveis existentes. Não copie o exemplo por cima das credenciais geradas. Arquivos `.env`, dados locais, dependências, cliente gerado e metadados de deploy estão ignorados pelo Git.

| Variável | Finalidade |
| --- | --- |
| DATABASE_URL | Banco da aplicação; conexão direta local ou pool do provedor. |
| DIRECT_DATABASE_URL | Opcional: conexão direta utilizada pelo Prisma Migrate quando há pool. |
| TEST_DATABASE_URL | Banco separado com nome contendo test; nunca o da aplicação. |
| SHADOW_DATABASE_URL | Banco descartável exclusivo do Prisma Migrate em desenvolvimento. |
| PORT / HOST | API: 3001 / 127.0.0.1 localmente; HOST=0.0.0.0 na hospedagem. |
| FRONTEND_ORIGINS | Origens exatas permitidas, separadas por vírgula; padrões locais localhost/127.0.0.1:5173. |
| NODE_ENV | development, test ou production. Produção ativa cookie Secure. |
| COOKIE_CROSS_SITE | false por padrão; true apenas em produção com SameSite=None/Secure. |
| TRUST_PROXY_HOPS | 0 localmente; 1 no proxy confiável do Render. |
| VITE_API_URL | /api por padrão, tanto no Vite quanto no proxy Vercel preparado. |
| API_PROXY_TARGET | Destino local do proxy Vite: http://127.0.0.1:3001. |

Apenas as duas últimas variáveis pertencem ao frontend. Nunca coloque segredos em variáveis VITE_. Configurações de produção e proxy estão detalhadas em `docs/DEPLOYMENT.md`.

## Modelo e regras de negócio

Users, sessions, categories, transactions, goals, contributions e budgets possuem chaves estrangeiras e índices. As migrations financeiras e de IA são aditivas e preservam os registros anteriores.

- Valores no banco: Decimal(11,2), positivos para transações/contribuições/limites. Cálculos financeiros e percentuais de orçamento usam centavos inteiros.
- Datas financeiras: DATE, sem horário. Auditoria/sessões: TIMESTAMPTZ, retornados em UTC.
- Categoria: única por proprietário/nome/tipo. O tipo é imutável após criação, para preservar o histórico; nome/cor são editáveis. Exclusão vinculada responde 409, sem excluir transações ou orçamentos.
- Transações selecionam uma categoria existente da conta e do mesmo tipo. API mantém compatibilidade com category por nome/tipo e aceita categoryId; o frontend envia o ID.
- A contribuição incrementa a meta e grava o histórico na mesma transação do banco. Ao atingir o alvo, a meta é concluída. Metas concluídas recusam novas contribuições. Elas não criam receitas/despesas automaticamente, evitando dupla contabilização.
- Excluir uma meta exclui seu histórico de contribuições, após confirmação na interface. Excluir orçamento preserva as transações.
- Orçamento é único por proprietário, categoria, mês e ano. Somente despesas daquele período entram no cálculo.
- Relatórios comparam o intervalo selecionado com o intervalo imediatamente anterior de mesma duração; o dashboard compara meses de calendário. O gráfico de saldo usa o acumulado anterior ao intervalo e mostra meses com movimentação.
- CSV possui BOM UTF-8, separador ponto e vírgula, aspas escapadas e neutralização de fórmulas em campos de texto.

Prisma Decimal pode ser serializado como texto exato nas respostas de metas e gravação de orçamento; a interface converte explicitamente para apresentação. Transações, indicadores e listagem de orçamentos usam valores numéricos em reais no contrato existente.

### Dados anteriores

O armazenamento da Fase 2 permanece intacto na chave `finantrack.transactions.v1`. O aviso permite exportar uma cópia local, sem enviá-la automaticamente à API. A conta local antiga permanece sem login e não é associada automaticamente a contas novas. Uma importação/transferência desses registros exige uma ação explícita futura.

## API

Sucesso: `{data: ...}`; erros: `{error:{code,message,details?}}`; exclusões/logout retornam 204 sem corpo.

| Métodos | Endpoint | Uso |
| --- | --- | --- |
| GET | /api/health | Saúde pública e conexão ao banco. |
| POST | /api/auth/register, /api/auth/login | Cadastro/login com nova sessão. |
| GET | /api/auth/me | Conta e CSRF da sessão atual. |
| POST | /api/auth/logout, /api/auth/password | Logout/troca de senha. |
| PATCH | /api/auth/profile | Atualização de nome. |
| GET, POST | /api/transactions | Listar/criar. |
| GET, PUT, DELETE | /api/transactions/:id | Consultar/substituir/excluir. |
| GET, POST | /api/categories | Listar/criar. |
| PATCH, DELETE | /api/categories/:id | Editar/excluir. |
| GET, POST | /api/goals | Listar/criar. |
| PATCH, DELETE | /api/goals/:id | Editar/concluir/excluir. |
| POST | /api/goals/:id/contributions | Registrar contribuição. |
| GET, POST | /api/budgets | Listar por month/year e criar. |
| PATCH, DELETE | /api/budgets/:id | Editar/excluir. |
| GET | /api/reports, /api/dashboard | Indicadores por from/to. |
| GET | /api/reports/export | CSV por from/to, somente da conta. |

Toda escrita autenticada exige cookie, Origin autorizado e X-CSRF-Token. Login/cadastro exigem Origin autorizado. O cliente HTTP envia tudo automaticamente e remove a identidade ao receber 401.

Exemplo de entrada de transação, usando um ID real retornado por GET /api/categories:

```json
{"description":"Curso","amount":123.45,"type":"expense","category":"Educação","categoryId":"ID-REAL-DA-CATEGORIA","date":"2026-11-05","notes":"Observação opcional"}
```

Meta: `{"name":"Reserva","targetAmount":5000,"deadline":"2027-12-31"}`. Contribuição: `{"amount":150.50}`. Orçamento: `{"categoryId":"ID-REAL","amount":600,"month":11,"year":2026}`.

## Segurança

Hash bcrypt custo 12; limite de senha de 72 bytes para evitar truncamento do bcrypt. Sessões opacas de 256 bits, com apenas SHA-256 do identificador salvo no banco. Cookie HttpOnly, Secure em produção, SameSite apropriado e sem Domain. Sessões expiram em sete dias; logout revoga a atual e troca de senha revoga todas.

CSRF por sessão, validação de Origin, CORS restrito com credenciais, Helmet, entrada validada com Zod, ORM com parâmetros e erros sem stack/detalhes internos. Limite por IP de 20 tentativas a cada 15 minutos nas rotas sensíveis, por instância. Tokens e senhas não são registrados pelo código nem armazenados no localStorage.

Recuperação de senha por email não foi habilitada porque não existe integração de envio configurada. Escala com múltiplas instâncias exige armazenamento compartilhado do limiter; detalhes e topologia de proxy em `docs/DEPLOYMENT.md`.

## Verificação

```powershell
npm test --prefix backend
npm run test:db --prefix backend
npm run lint --prefix backend
npm run build --prefix backend
npm test --prefix frontend
npm run lint --prefix frontend
npm run build --prefix frontend
npm run db:validate --prefix backend
npm run db:status --prefix backend
```

Referência anterior à IA: backend com 64 testes aprovados, incluindo PostgreSQL real, isolamento de contas, contribuições concorrentes, precisão monetária, orçamento por mês/ano, relatórios e CSV. frontend com 32 testes aprovados, incluindo formulários, estado, falhas, filtros e gerador de configuração de proxy. Lint e builds aprovados; TypeScript é verificado pelos builds.

Os testes reais usam banco dedicado e schema aleatório, aplicam as migrations correspondentes ao seu cenário e removem somente seu próprio schema. Sem TEST_DATABASE_URL, a suíte geral pula os testes reais; test:db exige a conexão separada.

As novas páginas foram conferidas no navegador com a conta já aberta, sem alterar seus registros. O build de produção carregou sem erros/avisos no console; viewport móvel conferida em 390 px. A conferência de gravações foi feita pelos testes HTTP/PostgreSQL e de formulários, sem inserir dados fictícios na sua conta. A impressão/PDF nativa não foi verificada em uma impressora nem como arquivo exportado.

A auditoria histórica da base estava sem alertas de execução; a consulta atual detectou alertas altos na cadeia Prisma/effect. A sugestão de downgrade incompatível não foi aplicada. Também permanecem avisos moderados na cadeia de desenvolvimento. Pacotes dos gráficos foram separados; o build do frontend não apresenta mais aviso de chunk acima de 500 kB.

## Publicação e continuidade

`render.yaml` prepara o backend e `frontend/vercel.json` o fallback SPA. Execute o gerador de proxy com a URL real do Render antes de publicar. Os passos completos, configurações Neon e validação dos cookies em HTTPS estão em [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Nenhum push/deploy foi realizado. Domínios, credenciais hospedadas e smoke test remoto dependem da sua autorização e das contas dos provedores. Até essa verificação, a conclusão refere-se aos fluxos implementados e testados localmente.

Melhorias futuras: recuperação por email com integração configurada, importação explícita do legado, paginação/agrupamentos no servidor para bases maiores, limpeza programada de sessões expiradas e limiter compartilhado para múltiplas instâncias.

[IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) registra a auditoria e os limites da entrega. Capturas históricas e documentação das fases anteriores estão em docs/.

![Categorias reais da conta](docs/screenshots/categories-final.png)


## FinanTrack AI — assistente local

A branch feature/ai-assistant acrescenta chat por conta, ferramentas somente leitura, documentos/RAG, agente limitado, MCP stdio e workflows n8n. Preserva todas as funcionalidades financeiras anteriores. Os componentes estão implementados; geração com modelo real, pgvector e execução no n8n **ainda não foram validados neste ambiente**. Não foram contratados serviços pagos, feito merge na main nem publicado o projeto.

### Executar IA local

1. Instale dependências: npm ci --prefix backend e npm ci --prefix frontend.
2. No banco **local/de desenvolvimento autorizado**, aplique as migrations: npm run db:deploy --prefix backend. Nunca use esse comando em produção sem revisar/autorizar a migration.
3. Instale Ollama pelo site oficial e escolha modelos que suportem tool calling e embeddings. Exemplo de configuração inicial: AI_ENABLED=true, AI_BASE_URL=http://127.0.0.1:11434, AI_MODEL=qwen2.5:3b, AI_EMBEDDING_MODEL=nomic-embed-text. Baixe os modelos explicitamente com ollama pull qwen2.5:3b e ollama pull nomic-embed-text. Isso exige internet, disco, RAM e capacidade de processamento locais; nenhum download foi feito automaticamente.
4. Mantenha o Ollama ativo, execute npm run dev --prefix backend e npm run dev --prefix frontend, entre na conta e abra Assistente IA. A API aceita apenas Ollama em loopback HTTP. OpenAI, Gemini e Anthropic não foram implementados; AIProvider é a interface de substituição futura.
5. Use a seção Documentos para PDF textual, TXT ou MD. Conversas/documentos ficam no PostgreSQL por usuário. A exclusão de documento remove seus chunks; não apaga respostas históricas que o citaram. Evite conteúdo que não deseja persistir. Não há política automática de retenção ainda.

### Arquitetura

```mermaid
flowchart LR
 UI[React: Assistente e documentos] --> API[Express: sessão e CSRF]
 API --> Agent[Agente: máximo 4 chamadas e 8 ferramentas]
 Agent --> Ollama[Ollama local: chat e embeddings]
 Agent --> Tools[Ferramentas somente leitura]
 Agent --> RAG[Busca semântica com referências]
 Tools --> Finance[FinanceService e cálculos em centavos]
 Finance --> DB[(Prisma e PostgreSQL)]
 RAG --> DB
 MCP[SDK MCP stdio] --> Tools
 N8N[n8n com token opt-in] --> Finance
```

### MCP, n8n e estudo

Na tela Assistente IA, gere token de leitura de sete dias somente se quiser conectar um cliente. Ele é mostrado uma vez, não é armazenado no navegador e pode ser revogado. Inicie MCP com npm run ai:mcp --prefix backend e FT_AI_ACCESS_TOKEN no ambiente privado. Veja [MCP](docs/ai/08-mcp.md) para a configuração do cliente.

Importe os quatro JSONs de [integrations/n8n](integrations/n8n/README.md), configure Bearer Auth e a URL local acessível, rode manualmente e só então ative. Não há envio automático a terceiros. Workflows não foram executados em n8n nesta entrega.

Ordem de estudo: [fundamentos](docs/ai/01-fundamentos-llm.md) → integração → prompts → embeddings → RAG → Function Calling → agentes → MCP → n8n → arquitetura, todos em docs/ai. [PRD](docs/PRD-FINANTRACK-AI.md) e [progresso real](docs/AI-IMPLEMENTATION-STATUS.md).

### Hospedagem e limites

A preparação existente prevê Vercel para frontend/proxy e Render para o backend Node/Prisma. Neon pode hospedar PostgreSQL e pgvector (configuração SQL opcional em docs/ai/05-rag.md). O código existente de deploy permanece preparado e desativado para deploy automático. O Ollama do seu PC **não está acessível por localhost no Render**. Em hospedagem mantenha AI_ENABLED=false até preparar um provedor ou serviço de inferência em ambiente autorizado; não há publicação definitiva funcional da IA. Nenhuma nova credencial é necessária para executar localmente.

Limites: 30 mensagens concluídas/24h por conta, 20 requisições IA/minuto, uma consulta de chat por conta e quatro simultâneas por processo; até 1 MB/50 mil caracteres por documento e 200 chunks por conta. Deploy com múltiplas instâncias requer coordenação compartilhada de concorrência/quota e limiter. Respostas continuam sujeitas a erro e prompt injection não é eliminado; ferramentas não escrevem dados e o backend nunca aceita SQL/userId do modelo. Dados financeiros consultados são apresentados como evidências.

Dependências de IA: SDK MCP oficial (linha v1), pdf-parse, react-markdown. Auditoria npm sinalizou alertas altos na cadeia Prisma/effect preexistente; a sugestão automática envolve downgrade incompatível e não foi aplicada. Consulte os resultados atuais de npm audit antes de publicar. Não afirme que a aplicação foi auditada integralmente.

Validação final desta branch: **77 testes backend e 33 frontend aprovados**, lint e builds aprovados. PDF textual sintético extraído em processo separado; MCP exercitado por stdio real. Embeddings/modelo Ollama reais, pgvector, execução n8n e inspeção visual autenticada permanecem pendentes. Consulte docs/AI-IMPLEMENTATION-STATUS.md.


## Validação local com Ollama — 28/11/2026
Ollama 0.40.19 instalado pelo pacote oficial no Windows. Modelos qwen3:8b e nomic-embed-text baixados. GPU RTX 2060 reconhecida com 6 GB de VRAM. Chat real respondeu; embeddings reais produziram dois vetores finitos de 768 dimensões. O agente usando AIProvider real completou duas chamadas ao modelo e uma chamada a ferramenta em aproximadamente 25 segundos, com dados inteiramente sintéticos. Contexto ajustado para 4096 e thinking desativado para esse hardware. Build e lint backend aprovados após o ajuste. backend/.env configurado localmente e não versionado. Nenhum dado financeiro real foi utilizado nessa verificação.

Ainda pendentes: execução de RAG completo com documentos reais escolhidos pelo usuário, pgvector opcional, workflows em n8n e inspeção autenticada da interface. A instalação local não configura esses serviços automaticamente. O Ollama consome RAM/VRAM enquanto carrega modelos; a primeira resposta pode demorar.


## Ollama real: qwen2.5:3b
Validação repetível com npm run verify:ollama --prefix backend. Usa o Ollama instalado, sem mocks do provedor, e exige TEST_DATABASE_URL local, dedicado e diferente do banco da aplicação. Cria e remove somente seu schema temporário; não usa dados financeiros reais. Resultado: comunicação, geração, Function Calling, agente com cálculo de 12,34 em fixture, embeddings de 768 dimensões, recuperação/RAG, consulta HTTP de documentos e isolamento entre duas contas aprovados. Modelo configurado: qwen2.5:3b (Ollama confirmou capacidade tools); qwen3:8b permanece alternativa instalada, sem necessidade de fallback neste teste. Contexto de 4096 prioriza RTX 2060/16 GB. Thinking é desabilitado apenas para qwen3; não é enviado ao qwen2.5.

O modo vetorial continua exact (arrays PostgreSQL/cosseno); pgvector e workflows em uma instância n8n continuam pendentes. Não houve uso de API paga nem alteração de banco de produção. Consulte docs/ai/OLLAMA-REAL-VALIDATION.json para o registro da execução atual.
