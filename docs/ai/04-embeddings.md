# Embeddings

## Conceito e utilidade
Vetores representam relações semânticas. Proximidade não é verdade nem valor monetário. Modelo e dimensão precisam coincidir; se mudar modelo, reimporte os documentos.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/rag.ts](../../backend/src/ai/rag.ts). É código implementado; a geração real depende de Ollama e modelos locais instalados. Testes automatizados usam dados sintéticos e mocks, sem finanças reais.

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
