# Limitações conhecidas — 29/11/2026

## CLOUD_UNAVAILABLE no RAG publicado

Observado no teste sintético concluído em 29/11 às 05:16 UTC (02:16 em São Paulo). Geração e agente financeiro passaram; o upload PDF e embeddings passaram, mas a consulta RAG retornou 503 CLOUD_UNAVAILABLE. Uma única repetição manual com PDF curto e código exclusivo foi aprovada às 05:17 UTC, com resposta em 3.538 ms e fonte anexada. Documentos e lançamentos de teste foram removidos.

A origem do erro permanece desconhecida. Não houve acesso autenticado aos logs Render, e a investigação foi suspensa a pedido do usuário. O código atual mascara diferentes falhas do provedor sob o mesmo erro; não se deve atribuir o incidente a timeout, cota ou indisponibilidade Google sem evidência adicional.

**Estado:** limitação registrada para revisão, sem correção funcional nesta etapa. A repetição bem-sucedida é evidência de recuperação naquela execução, não garantia de estabilidade. O adaptador e a API não fazem retry automático; repetir manualmente um envio pode gerar nova chamada/histórico, portanto não há promessa de idempotência entre solicitações independentes.

**Retomada futura, apenas quando solicitada:** analisar logs sanitizados correlacionados ao horário e definir diagnóstico/retry limitado com orçamento de tempo e proteção contra duplicação. Não acrescentar reenvio automático no frontend como solução sem revisão. Não registrar prompts, documentos, cookies, tokens ou chaves em logs.

## Outros limites preservados

n8n permanece fora da produção por alertas de dependências. A quota de IA é por conta/processo e não um teto global Gemini; o Free Tier continua sujeito às cotas do provedor. Não há OCR, limite distribuído para múltiplas instâncias ou política automática de retenção de conversas.

Detalhes, evidências e preparação do merge: [integração com main](MAIN-INTEGRATION.md).
