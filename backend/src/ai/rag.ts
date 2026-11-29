import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { z } from 'zod';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { AIProvider, Tool } from './provider.js';
import { AppError } from '../utils/AppError.js';
export const uploadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/\.(pdf|txt|md)$/i),
    base64: z
      .string()
      .min(1)
      .max(1_400_000)
      .regex(/^[A-Za-z0-9+/]*={0,2}$/),
  })
  .strict();
export function chunks(text: string) {
  if (!text.trim() || text.length > 50000 || text.includes('\0'))
    throw new AppError(
      400,
      'DOCUMENT_TEXT',
      'Envie texto válido com até 50 mil caracteres. PDF escaneado exige OCR externo.',
    );
  const result: string[] = [];
  for (let offset = 0; offset < text.length; offset += 850)
    result.push(text.slice(offset, offset + 1000));
  return result;
}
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
  if (bytes.length > 1_000_000)
    throw new AppError(413, 'DOCUMENT_SIZE', 'Limite de 1 MB por documento.');
  if (!name.toLowerCase().endsWith('.pdf')) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      throw new AppError(400, 'DOCUMENT_ENCODING', 'Use texto UTF-8.');
    }
  }
  if (bytes.subarray(0, 5).toString() !== '%PDF-')
    throw new AppError(400, 'DOCUMENT_TYPE', 'Arquivo não corresponde a PDF.');
  return new Promise((resolve, reject) => {
    const parserPath = createRequire(import.meta.url).resolve('pdf-parse');
    const script = `const {PDFParse}=require(${JSON.stringify(parserPath)});const parts=[];process.stdin.on('data',p=>parts.push(p));process.stdin.on('end',async()=>{try{const parser=new PDFParse({data:new Uint8Array(Buffer.concat(parts))});const result=await parser.getText();await parser.destroy();process.stdout.write(JSON.stringify(result.text.slice(0,50001)));}catch{process.exitCode=1;}});`;
    const child = spawn(
      process.execPath,
      ['--max-old-space-size=128', '-e', script],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] },
    );
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(
        new AppError(
          400,
          'PDF_TIMEOUT',
          'Não foi possível extrair o PDF no tempo permitido.',
        ),
      );
    }, 10000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (value: string) => {
      output += value;
      if (output.length > 400000) {
        child.kill();
        reject(new AppError(413, 'PDF_TEXT', 'Texto do PDF excede o limite.'));
      }
    });
    child.stdin.on('error', () => {});
    child.once('error', () => {
      clearTimeout(timer);
      reject(
        new AppError(400, 'PDF_INVALID', 'Falha ao iniciar extração isolada.'),
      );
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new AppError(400, 'PDF_INVALID', 'PDF não suportado.'));
        return;
      }
      try {
        const text: unknown = JSON.parse(output);
        if (typeof text !== 'string') throw new Error();
        resolve(text);
      } catch {
        reject(new AppError(400, 'PDF_INVALID', 'Texto extraído inválido.'));
      }
    });
    child.stdin.end(bytes);
  });
}

export async function ingest(
  db: PrismaClient,
  userId: string,
  provider: AIProvider,
  input: unknown,
) {
  const body = uploadSchema.parse(input);
  const parts = chunks(
    await extractDocument(body.name, Buffer.from(body.base64, 'base64')),
  );
  const vectors = await provider.embed(parts);
  if (
    vectors.length !== parts.length ||
    vectors.some(
      (v) =>
        !v.length ||
        v.length !== vectors[0].length ||
        v.some((n) => !Number.isFinite(n)) ||
        Math.hypot(...v) === 0,
    )
  )
    throw new AppError(502, 'EMBEDDINGS_INVALID', 'Vetores incompatíveis.');
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
    if (
      (await tx.aiChunk.count({ where: { document: { userId } } })) +
        parts.length >
      200
    )
      throw new AppError(
        413,
        'DOCUMENT_QUOTA',
        'Limite de 200 trechos por conta. Exclua documentos antigos.',
      );
    return tx.aiDocument.create({
      data: {
        userId,
        name: body.name,
        model: provider.embeddingModel,
        chunks: {
          create: parts.map((content, i) => ({
            content,
            embedding: vectors[i],
          })),
        },
      },
      select: { id: true, name: true, createdAt: true },
    });
  });
}
export const searchTool: Tool = {
  type: 'function',
  function: {
    name: 'searchDocuments',
    description:
      'Consultar documentos do usuário por busca semântica; não utilizar para somar valores das transações.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', maxLength: 1000 } },
      required: ['query'],
      additionalProperties: false,
    },
  },
};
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
      'EMBEDDINGS_INVALID',
      'Vetor de consulta inválido.',
    );
  if (process.env.AI_VECTOR_MODE === 'pgvector') {
    const installed = await db.$queryRaw<
      { available: boolean }[]
    >`SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname='vector') AS available`;
    if (!installed[0]?.available)
      throw new AppError(
        503,
        'VECTOR_UNAVAILABLE',
        'pgvector não está habilitado neste banco. Use exact ou solicite a ativação administrativa da extensão.',
      );
    const literal = '[' + vector.join(',') + ']';
    const rows = await db.$queryRaw<
      {
        id: string;
        documentId: string;
        name: string;
        content: string;
        score: number;
      }[]
    >`
      SELECT c.id,c."documentId",d.name,c.content,1-(c.embedding::vector <=> ${literal}::vector) AS score
      FROM ai_chunks c JOIN ai_documents d ON d.id=c."documentId"
      WHERE d."userId"=${userId}::uuid AND d.model=${provider.embeddingModel}
        AND cardinality(c.embedding)=${vector.length}
      ORDER BY c.embedding::vector <=> ${literal}::vector LIMIT 4`;
    return rows
      .filter((r) => r.score >= 0.3)
      .map((r) => ({
        source: `[doc:${r.documentId}:${r.id}]`,
        name: r.name,
        text: r.content,
        score: r.score,
      }));
  }
  const rows = await db.aiChunk.findMany({
    where: { document: { userId, model: provider.embeddingModel } },
    include: { document: { select: { name: true } } },
    take: 200,
  });
  return rows
    .map((row) => ({
      source: `[doc:${row.documentId}:${row.id}]`,
      name: row.document.name,
      text: row.content,
      score: cosine(vector, row.embedding),
    }))
    .filter((row) => row.score >= 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}
