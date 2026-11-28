# n8n — integrações opt-in

Os quatro JSONs podem ser importados no n8n: relatório semanal, resumo mensal, alertas de orçamento e metas. Eles estão desativados e **não foram executados em uma instância n8n nesta entrega**. Não há envio a email, Telegram ou serviços externos.

1. Execute o FinanTrack e aplique migrations localmente.
2. Autentique-se no frontend e gere um token de leitura na seção de integrações do assistente (sete dias, revogável). Não reutilize senha nem cookie da sessão.
3. Importe um JSON via Import from File no n8n. No nó HTTP, escolha a credencial Bearer Auth e salve o token no cofre de credenciais do n8n. Não o grave no workflow exportado.
4. Ajuste a URL para a API alcançável **somente no ambiente autorizado**. host.docker.internal é um exemplo para Docker Desktop. Backend em loopback não é automaticamente acessível em containers: prefira n8n no host ou proxy local restrito; não exponha a API sem TLS/autenticação. Nenhuma alteração de firewall foi realizada.
5. Execute manualmente, confira o resultado JSON e só então ative o agendamento no horário America/Sao_Paulo.

O alerta filtra categorias com alert=near (80%) ou exceeded (100%). Relatórios usam cálculos FinanceService, não estimativas da IA. As execuções não persistem resultados de sucesso/erro por padrão nos arquivos; evite logs manuais de valores. Qualquer notificação para terceiros exige configurar destino e consentimento separado do usuário.

Endpoints: GET /api/integrations/financial-report?from=YYYY-MM-DD&to=YYYY-MM-DD, /budget-status?month=1&year=2026, /goals. Header Authorization: Bearer TOKEN. Conta inferida do token, nunca de userId informado. Sem token: 401; limite: dez consultas/minuto por conta. Revogue tokens que não usa e renove antes da expiração.
