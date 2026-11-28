# RAG e documentos

## Conceito e utilidade
RAG recupera evidência antes da geração. SQL continua responsável pelos valores estruturados. O upload aceita PDF textual/TXT/MD, 1 MB, 50 mil caracteres, 200 chunks por conta.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/rag.ts](../../backend/src/ai/rag.ts). É código implementado; a geração real depende de Ollama e modelos locais instalados. Testes automatizados usam dados sintéticos e mocks, sem finanças reais.

Fluxo: Upload base64 JSON → assinatura/UTF-8 → processo filho isolado PDF → chunks 1000/overlap150 → embeddings → Prisma → busca top4, score≥0,3 → fontes doc:id:chunk.

### Trecho do código real

```ts
export async function retrieve(
  db: PrismaClient,
  userId: string,
  provider: AIProvider,
  args: unknown,
) {
  const { query } = z
    .object({ query: z.string().trim().min(1).max(1000) })
    .strict()
    .parse(args);
  const [vector] = await provider.embed([query]);
  if (!vector?.length || vector.some((v) => !Number.isFinite(v)))
    throw new AppError(
      502,
```

## Exemplo e exercício
Suba dois documentos sintéticos por contas distintas e prove que nunca se cruzam.

## Pergunta de entrevista
Por que não usar RAG para somar despesas? Recuperação parcial perde registros; FinanceService faz a consulta completa e calcula em centavos.

## Verificação e limites
Veja [estado real](../AI-IMPLEMENTATION-STATUS.md), [PRD](../PRD-FINANTRACK-AI.md) e os testes em backend/tests/ai*.test.ts, rag.test.ts e mcp.test.ts. Prompts não eliminam alucinações; nunca use o texto gerado como autorização de escrita.

## pgvector opcional

AI_VECTOR_MODE=exact é padrão: Float[] persistidos e cosseno exato em até 200 chunks por usuário. Não são vetores inventados; embeddings vêm de /api/embed. Para pgvector compatível, um administrador pode executar CREATE EXTENSION IF NOT EXISTS vector no banco autorizado e configurar AI_VECTOR_MODE=pgvector. A consulta parametrizada usa embedding::vector <=> vetor_consulta::vector; não cria índice ANN. Não foi executada localmente porque a extensão não está instalada. Neon documenta suporte a pgvector: https://neon.com/docs/extensions/pgvector. Nenhuma conta Neon foi criada.
