# Embeddings

## Conceito e utilidade
Vetores representam relações semânticas. Proximidade não é verdade nem valor monetário. Modelo e dimensão precisam coincidir; se mudar modelo, reimporte os documentos.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/rag.ts](../../backend/src/ai/rag.ts). A suíte usa mocks para decisões determinísticas e verificadores separados para inferência Ollama real. Os testes financeiros usam contas sintéticas, sem dados pessoais. Consulte o relatório de progresso para distinguir o que foi executado de preparação para produção.

Fluxo: Texto → /api/embed → Float[] PostgreSQL → cosseno.

### Trecho do código real

```ts
export function cosine(a: number[], b: number[]) {
  if (
    !a.length ||
    a.length !== b.length ||
    [...a, ...b].some((v) => !Number.isFinite(v))
  )
    return 0;
  const norm = Math.hypot(...a) * Math.hypot(...b);
  return norm ? a.reduce((sum, v, i) => sum + v * b[i], 0) / norm : 0;
}
export async function extractDocument(
  name: string,
  bytes: Buffer,
): Promise<string> {
```

## Exemplo e exercício
Calcule cosseno de [1,0] com [0,1] e depois [1,0].

## Pergunta de entrevista
Busca vetorial é busca por palavra? Não; depende das representações do modelo e pode recuperar paráfrases.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.


## Evolução da implementação
Consulte [configuração híbrida](11-cloud-and-deployment.md) e o relatório de progresso para a distinção entre caminhos realmente executados e testes com mocks. Gemini utiliza namespace próprio para embeddings e exige consentimento antes de transferir dados. As ferramentas financeiras e o isolamento por usuário permanecem compartilhados. Os scripts verify:pdf, verify:pgvector e verify:n8n permitem reproduzir as verificações adicionais em ambientes locais isolados.
