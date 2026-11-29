# FinanTrack AI — estado real em 28/11/2026

Branch feature/ai-assistant. A implementação anterior foi preservada; esta etapa acrescentou validação pgvector/PDF/n8n e seleção local/nuvem. Não houve contratação, deploy, merge na main ou alteração do banco Neon de produção.

## Resultados executados

| Área | Resultado e evidência |
|---|---|
| PostgreSQL local | PostgreSQL 18, extensão pgvector 0.8.7 compilada e instalada no Windows; habilitada nos bancos locais finantrack e finantrack_test. AI_VECTOR_MODE=pgvector no .env local preservado e ignorado. |
| pgvector + Ollama | verify:pgvector passou com qwen2.5:3b e nomic-embed-text real, 768 dimensões, consulta parametrizada, filtros de usuário/modelo, RAG e isolamento. PGVECTOR-VALIDATION.json. |
| PDF real | verify:pdf passou com dummy.pdf público do W3C: extração em processo filho, upload autenticado, embeddings reais, recuperação pgvector, geração com fonte e exclusão. PDF-REAL-VALIDATION.json. Sem documentos financeiros pessoais. |
| n8n | Versão 2.49.8 instalada isoladamente. Quatro workflows executados por CLI real contra Express/PostgreSQL: semanal, mensal anterior, orçamento e metas. Valores e alerta near em 85% verificados. Health e HTML do editor responderam 200 após inicialização; instância de verificação encerrada. N8N-VALIDATION.json. Agendamentos originais inativos. |
| IA em nuvem | Adaptador Gemini REST implementado: chat, Function Calling e embeddings; autorização administrativa, chave privada e consentimento por operação. Quatro testes de contrato com mocks; nenhuma inferência remota real sem chave autorizada. |
| Backend | 81 testes aprovados, sem testes pulados; inclui PostgreSQL e isolamento de contas, sessão/CSRF e MCP stdio. Lint e build aprovados. Prisma validate aprovado, seis migrations locais atualizadas. |
| Frontend | 33 testes aprovados; lint e build aprovados. Interface preservada, com consentimento adicional quando o backend informa provedor remoto. |
| Materiais | Dez guias revisados, índice de estudo, PRD, arquitetura, README e comparação de hospedagem atualizados. |

Os relatórios JSON usam timestamps UTC; a execução desta etapa ocorreu em 28/11 no fuso America/Sao_Paulo. Contas/transações dos verificadores são sintéticas. O PDF é público e textual. Schemas temporários da aplicação foram removidos; o schema próprio do n8n permanece para uso local.

## Limites observados nos testes

O modelo pode parafrasear o texto e variar a forma da citação. Uma execução falhou por exigir a frase literal completa na resposta, embora a extração e a fonte estivessem corretas. A checagem preserva a frase literal no trecho extraído e exige conteúdo relevante + referência na geração. A execução final passou. O backend mantém também evidências estruturadas, sem depender somente da citação escrita pelo modelo.

O pgvector atual usa casts dos arrays existentes e busca exata, sem índice HNSW/IVFFlat. Isso preserva os dados e atende ao limite de 200 chunks por conta; corpus maior exige avaliação de índice e migração própria. PDF digitalizado/OCR e compatibilidade com todos os formatos bancários não foram demonstrados.

O n8n foi executado com Manual Trigger em cópias de validação. Não foi demonstrado disparo de agendamento ao longo de dias, nem notificação para terceiros. O aviso sobre Python runner ausente não impediu o Code node JavaScript. A configuração local não equivale a uma instalação n8n pronta para internet.

## Pendências reais

- Neon: aplicar o SQL opcional e testar numa branch de desenvolvimento autorizada; a documentação oficial confirma suporte, mas não foi feita alteração/conexão em produção.
- Gemini: fornecer uma chave de projeto gratuito autorizado e executar inferência, Function Calling, embeddings e RAG reais no provedor escolhido. Sem isso, o adaptador é validado apenas por contrato com mocks. Verificar condições de uso de dados e cotas antes de ativar; não habilitar faturamento.
- n8n pessoal: criar a conta local pelo editor, salvar um token revogável do usuário no cofre, ajustar URL e decidir se/quando ativar os quatro agendamentos.
- Produção: deploy e smoke tests Vercel/Render/Neon dependem de autorização. Limiter/concorrência compartilhados e política de retenção continuam melhorias para múltiplas instâncias.
- Revisão de dependências: alertas anteriores na cadeia Prisma/effect e transitivas precisam de análise antes de publicação; não foi aplicado downgrade incompatível.
- Inspeção visual autenticada da nova autorização remota continua pendente; testes React não substituem essa inspeção.

## Reproduzir

Siga README.md e integrations/n8n/README.md. Com PostgreSQL de testes, Ollama e modelos ativos:

```powershell
npm test --prefix backend
npm run lint --prefix backend
npm run build --prefix backend
npm test --prefix frontend
npm run lint --prefix frontend
npm run build --prefix frontend
npm run db:validate --prefix backend
npm run db:status --prefix backend
npm run verify:pgvector --prefix backend
npm run verify:pdf --prefix backend
npm run verify:n8n --prefix backend
```

Não use credenciais de produção nos verificadores. Nunca versione .env, environment.json, tokens ou logs locais.
