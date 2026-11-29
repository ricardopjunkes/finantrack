# RAG e documentos

## Conceito e utilidade
RAG recupera evidência antes da geração. SQL continua responsável pelos valores estruturados. O upload aceita PDF textual/TXT/MD, 1 MB, 50 mil caracteres, 200 chunks por conta.

## Implementação no FinanTrack
Arquivo: [backend/src/ai/rag.ts](../../backend/src/ai/rag.ts). A suíte usa mocks para decisões determinísticas e verificadores separados para inferência Ollama real. Os testes financeiros usam contas sintéticas, sem dados pessoais. Consulte o relatório de progresso para distinguir o que foi executado de preparação para produção.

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

AI_VECTOR_MODE=exact é padrão: Float[] persistidos e cosseno exato em até 200 chunks por usuário. Não são vetores inventados; embeddings vêm do provedor configurado. O caminho pgvector foi validado com extensão 0.8.7, PostgreSQL 18, nomic-embed-text real e isolamento entre contas. Neste PC, AI_VECTOR_MODE=pgvector foi configurado. A consulta parametrizada usa embedding::vector <=> vetor_consulta::vector; não cria índice ANN. É busca exata pelo operador da extensão, adequada ao limite atual de 200 chunks. O PDF público textual da W3C também passou por esse caminho. PDF digitalizado sem camada textual exige OCR não implementado.

## Configurar em outro PostgreSQL ou Neon

No Windows, instale a extensão correspondente à versão/arquitetura do PostgreSQL. A compilação oficial usa Visual Studio C++ Build Tools, vcvars64 e nmake, conforme [pgvector](https://github.com/pgvector/pgvector#windows). Neste PC, a compilação v0.8.7 e a cópia dos arquivos exigiram elevação administrativa; isso não deve rodar no startup da aplicação.

Após instalar os arquivos, abra o Query Tool do pgAdmin ou psql no banco de desenvolvimento autorizado e execute backend/sql/pgvector.sql. O SQL cria a extensão, sem apagar ou migrar dados. Verifique extversion antes de definir AI_VECTOR_MODE=pgvector e reinicie a API. Sem extensão, o backend devolve VECTOR_UNAVAILABLE; pode-se voltar a exact.

O [Neon documenta suporte a pgvector](https://neon.com/docs/extensions/pgvector). Primeiro crie uma branch de desenvolvimento autorizada e execute o SQL nela pelo SQL Editor/pgAdmin, usando a conexão direta para administração. Preserve DATABASE_URL com pool para a aplicação e o uso TLS existente. Valide filtros de usuário, dimensões e planos antes de promover qualquer alteração. Nenhuma conexão nem extensão de produção Neon foi alterada; o caminho foi validado na branch ai-test autorizada (extensão 0.8.7, TLS, cosseno e filtros de conta/dimensão, com rollback). A ativação em produção permanece fora da autorização. O SQL opcional foi mantido fora das migrations automáticas justamente para não executar em produção no próximo build.


## Evolução da implementação
Consulte [configuração híbrida](11-cloud-and-deployment.md) e o relatório de progresso para a distinção entre caminhos realmente executados e testes com mocks. Gemini utiliza namespace próprio para embeddings e exige consentimento antes de transferir dados. As ferramentas financeiras e o isolamento por usuário permanecem compartilhados. Os scripts verify:pdf, verify:pgvector e verify:n8n permitem reproduzir as verificações adicionais em ambientes locais isolados.
