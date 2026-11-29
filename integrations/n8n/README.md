# n8n — automações locais opt-in

**Publicação bloqueada:** a revisão atual encontrou alertas transitivos altos/críticos no runtime isolado 2.49.8. O wrapper recusa NODE_ENV=production. Não exponha essa instalação na internet; veja [revisão e gates](../../docs/PRODUCTION-AI-READINESS.md). Os quatro workflows já validados permanecem inativos.

Os quatro workflows foram executados em n8n 2.49.8, consultando uma API Express com PostgreSQL e contas sintéticas: relatório semanal, resumo do mês anterior, alerta de orçamento e acompanhamento de metas. O relatório está em [N8N-VALIDATION.json](../../docs/ai/N8N-VALIDATION.json). Os arquivos originais continuam inativos. Não há envio a email, Telegram ou terceiros.

## Instalação isolada

Requer Node compatível com n8n e PostgreSQL local. Neste PC, Node 24 e PostgreSQL 18 foram utilizados. Não é necessário PowerShell 7 nem Docker.

Na raiz do repositório:

```powershell
npm install --prefix integrations/n8n/.runtime n8n@2.49.8 --no-audit --no-fund
npm run verify:n8n --prefix backend
node integrations/n8n/local.mjs start
```

O wrapper lê backend/.env e exige TEST_DATABASE_URL local, com nome de banco contendo test. Cria somente o schema finantrack_n8n_local nesse banco; o n8n usa PostgreSQL, sem SQLite. O verificador usa ainda um schema aleatório para as fixtures da API e remove esse schema ao terminar. Não execute reset geral do banco: o schema do n8n é persistente.

O primeiro start pode levar alguns minutos. Acesse http://127.0.0.1:5678 e crie sua conta local de administrador. A chave de criptografia e a configuração ficam em .local/environment.json; runtime, configurações, credenciais e logs são ignorados pelo Git. Proteja essa pasta como seu .env. Não remova a chave de criptografia se quiser preservar acesso às credenciais. A instância escuta somente em loopback, sem alteração de firewall.

Não deixe a interface aberta durante verify:n8n: o executor CLI também usa o broker local. Os workflows usam JavaScript; o aviso de Python runner ausente não impede esses quatro fluxos e não exige instalar Python.

## Configurar seus workflows

1. Execute backend/frontend e autentique-se no FinanTrack.
2. Gere o token de leitura no assistente. Ele expira em sete dias e pode ser revogado. Não use sua senha nem cookie.
3. Importe um JSON original pelo editor n8n. No nó Consultar FinanTrack, crie a credencial Bearer Auth e salve o token no cofre.
4. Para esta instalação no host, troque host.docker.internal:3001 por 127.0.0.1:3001. O endereço original é um exemplo para Docker Desktop. Confira o esquema HTTP local; para acesso remoto autorizado, exija HTTPS e autenticação.
5. Execute manualmente e confira os dados. Só ative o Schedule Trigger após configurar sua conta e decidir os horários. O timezone é America/Sao_Paulo.

O relatório semanal consulta os sete dias anteriores; o mensal consulta o mês anterior. O Code node do orçamento retorna somente near (80%) ou exceeded (100%). Os cálculos são do FinanceService, sem depender da IA. Metas retorna os registros da conta do token.

## Verificação repetível

verify:n8n importa cópias com Manual Trigger, credencial temporária, API em porta efêmera e dados sintéticos. Confere conclusão do workflow, respostas HTTP e resultados numéricos/filtro. Não ativa os agendamentos originais. A credencial de fixture deixa de funcionar quando o schema temporário da API é removido. Os logs locais são apenas para diagnóstico dos dados sintéticos e não devem ser versionados.

Endpoints: GET /api/integrations/financial-report?from=YYYY-MM-DD&to=YYYY-MM-DD, /budget-status?month=1&year=2026 e /goals. Authorization: Bearer TOKEN. A conta vem do token; não há userId selecionável. Sem token: 401; limite de dez consultas/minuto por conta.

Os workflows/configuração desabilitam persistência dos resultados de execução. Não adicione logs de valores nem notificações externas sem escolher o destino e obter autorização. Usar n8n fora do PC requer revisão própria de TLS, backup, runners, credenciais e limites; nenhum serviço de hospedagem foi contratado.

[CLI oficial](https://docs.n8n.io/hosting/cli-commands/) · [Task runners](https://docs.n8n.io/hosting/configuration/task-runners/)
