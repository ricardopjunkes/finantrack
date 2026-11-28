# Integração com API de IA

## Conceito e utilidade
AIProvider é a fronteira substituível. Ollama usa HTTP local, sem chave comercial. OpenAI, Gemini e Anthropic são alternativas futuras: não foram implementadas nem contratadas.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/provider.ts](../../backend/src/ai/provider.ts). É código implementado; a geração real depende de Ollama e modelos locais instalados. Testes automatizados usam dados sintéticos e mocks, sem finanças reais.

Fluxo: Express autenticado → AIProvider → /api/chat ou /api/embed.

### Trecho do código real

```ts
export interface AIProvider {
  chat(messages: Message[], tools?: Tool[]): Promise<Message>;
  embed(texts: string[]): Promise<number[][]>;
  readonly embeddingModel: string;
}
const message = z.object({
  role: z.literal('assistant'),
  content: z.string().max(20000),
  tool_calls: z
    .array(
      z.object({
        function: z.object({
          name: z.string().max(100),
          arguments: z.record(z.string(), z.unknown()),
```

## Exemplo e exercício
Crie um provedor de teste que retorna uma mensagem fixa e simula timeout.

## Pergunta de entrevista
Por que backend? Protege credenciais e aplica autorização, limites e minimização antes de enviar dados.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.
