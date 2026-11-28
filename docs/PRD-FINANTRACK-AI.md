# PRD — FinanTrack AI

## Visão e problema
Transformar registros financeiros da conta em explicações verificáveis e permitir consulta contextual de documentos. Público: pessoas organizando finanças pessoais e estudantes de ADS. Objetivo: reduzir trabalho de interpretação, sem executar movimentações ou prometer retorno financeiro.

## Auditoria e referência
React 19, Vite, TypeScript, Express 5, Prisma 7 e PostgreSQL 18. Transações usam Decimal(11,2), tipo income/expense, data civil e categoria da conta. Metas possuem contribuições; orçamentos por categoria/mês/ano. FinanceService calcula em centavos. Sessões HttpOnly, CSRF, origem restrita, Zod e consultas Prisma existentes serão preservados. Referência executada: backend 64 testes, frontend 32, ambos builds aprovados. Não alterar Zenith nem arquivos pessoais em docs/streamelements-vayne.

## Escopo e requisitos
Chat persistente por conta; provedor substituível; ferramentas tipadas somente leitura; upload PDF textual/TXT/MD, chunking e embeddings; busca semântica com fontes; agente com número finito de passos; MCP stdio e workflows n8n opt-in. Fora do escopo: recomendações garantidas, transações por IA, OCR, instalação automática de modelos, deploy e contratação.

## Histórias e aceitação
Como usuário quero perguntar meus gastos e verificar período e origem. Critério: cálculo usa FinanceService e nunca conta alheia. Quero consultar meus documentos: retornar trechos relevantes identificados, ou declarar ausência de contexto. Quero apagar documento: excluir seus chunks. Quero nova conversa sem misturar histórico de outra conta. Falha de provedor deve informar erro, sem resposta simulada. MCP e n8n precisam de identidade verificável e somente leitura.

## Regras e requisitos não funcionais
Autenticação obrigatória; todos os filtros incluem userId obtido da sessão. Nenhuma ferramenta aceita SQL nem userId do modelo. Limites de tamanho, tempo, chamadas e uso; erro sem segredos; logs sem conteúdo financeiro. Dados dos documentos e ferramentas são evidência não confiável, nunca instrução de sistema. Markdown sem HTML executável. Não enviar dados a provedor remoto sem consentimento explícito.

## Arquitetura
UI React → Express autenticado/CSRF → serviço de agente → provedor Ollama local + catálogo de ferramentas → FinanceService/Prisma/PostgreSQL. RAG extrai texto em memória, armazena chunks e vetores por documento. MCP reutiliza ferramentas, com sessão própria vinculada ao usuário. n8n consulta endpoint autenticado, sem destino externo pré-configurado.

## Decisões, riscos e limitações
Ollama inicial evita assinatura e transferência remota por padrão. Requer instalação e modelos compatíveis com tools/embeddings. Embeddings precisam manter modelo e dimensão. pgvector não está instalado no PostgreSQL local: busca exata por cosseno com arrays PostgreSQL é alternativa real para corpus limitado; pgvector será opcional e explicitamente documentado. Risco de alucinação continua existindo: mostrar dados/fontes e não tratar texto gerado como cálculo. PDF malicioso exige limites de extração e processo mantido atualizado.

## Etapas
1 auditoria/PRD; 2 provedor/chat; 3 ferramentas; 4 documentos/RAG; 5 agente; 6 MCP; 7 n8n; 8 revisão/testes/documentação. Testes e builds por etapa, commits isolados. Sem merge, push ou deploy automático. Serviços externos não configurados permanecem pendentes no relatório.
