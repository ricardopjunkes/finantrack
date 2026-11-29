# Model Context Protocol

## Conceito e utilidade
MCP padroniza discovery e tool calls entre clientes e servidores. Não é a rota REST /ai/chat. Usamos SDK oficial v1.32.2, compatível com o transporte stdio implementado.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/mcp-server.ts](../../backend/src/ai/mcp-server.ts). A suíte usa mocks para decisões determinísticas e verificadores separados para inferência Ollama real. Os testes financeiros usam contas sintéticas, sem dados pessoais. Consulte o relatório de progresso para distinguir o que foi executado de preparação para produção.

Fluxo: Cliente MCP → stdio → token dedicado → catálogo → FinanceService → resultado MCP.

### Trecho do código real

```ts
export function createMcpServer(db: PrismaClient, token: string) {
  const server = new McpServer({
    name: 'finantrack-readonly',
    version: '1.0.0',
  });
  for (const name of toolNames)
    server.registerTool(
      name,
      {
        description:
          'Consulta financeira somente leitura da conta vinculada ao token.',
        inputSchema: toolSchema(name),
        annotations: { readOnlyHint: true, destructiveHint: false },
      },
```

## Exemplo e exercício
Conecte um cliente usando a configuração abaixo e execute getFinancialGoals com {}.

## Pergunta de entrevista
MCP substitui Function Calling? Não; MCP é o protocolo de interoperabilidade, Function Calling é a interface de decisão do modelo.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.

## Configuração de cliente stdio

Gere token na tela Assistente IA → Conexões. Forneça FT_AI_ACCESS_TOKEN somente no ambiente privado do cliente. Inicie com cwd apontando para backend, para carregar DATABASE_URL de seu .env. Exemplo estrutural (substitua caminho; não publique token):

```json
{"mcpServers":{"finantrack":{"command":"node","args":["/CAMINHO/FINANTRACK/backend/dist/ai/mcp.js"],"env":{"DATABASE_URL":"CONFIGURAR_NO_CLIENTE_PRIVADO","FT_AI_ACCESS_TOKEN":"TOKEN_PRIVADO"}}}}
```

Compile primeiro com npm run build --prefix backend. Em desenvolvimento use npm run ai:mcp --prefix backend com o token no ambiente. Discovery: tools/list; chamada: tools/call com name=getFinancialGoals, arguments={}. Resposta: content:[{type:text,text:"[]"}] se não há metas. SDK foi testado com transporte in-memory oficial e também por stdio real contra PostgreSQL de testes. A configuração em um cliente gráfico externo permanece validação manual.
