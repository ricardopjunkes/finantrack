import { describe, it, expect, vi } from 'vitest';
import {
  chunks,
  cosine,
  uploadSchema,
  extractDocument,
  retrieve,
} from '../src/ai/rag.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
describe('RAG', () => {
  it('divide texto com overlap e limita conteúdo', () => {
    expect(chunks('a'.repeat(2000))).toHaveLength(3);
    expect(() => chunks('')).toThrow();
    expect(() => chunks('x'.repeat(50001))).toThrow();
    expect(() => chunks('a\0b')).toThrow();
  });
  it('busca por similaridade real, dimensão e vetores inválidos', () => {
    expect(cosine([1, 0], [1, 0])).toBe(1);
    expect(cosine([1, 0], [0, 1])).toBe(0);
    expect(cosine([1], [1, 0])).toBe(0);
    expect(cosine([0], [0])).toBe(0);
  });
  it('valida upload e assinatura PDF', async () => {
    expect(() =>
      uploadSchema.parse({ name: 'virus.exe', base64: 'abc=' }),
    ).toThrow();
    await expect(
      extractDocument('x.pdf', Buffer.from('not pdf')),
    ).rejects.toMatchObject({ code: 'DOCUMENT_TYPE' });
    await expect(
      extractDocument('x.txt', Buffer.alloc(1000001)),
    ).rejects.toMatchObject({ code: 'DOCUMENT_SIZE' });
  });
  it('recupera somente usuário e modelo solicitados', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'c',
        documentId: 'd',
        content: 'Texto sintético',
        embedding: [1, 0],
        document: { name: 'teste.txt' },
      },
    ]);
    const provider = {
      embeddingModel: 'mock',
      embed: vi.fn().mockResolvedValue([[1, 0]]),
      chat: vi.fn(),
    };
    const db = { aiChunk: { findMany } } as unknown as PrismaClient;
    const rows = await retrieve(db, 'owner', provider, { query: 'Teste' });
    expect(findMany.mock.calls[0][0].where).toEqual({
      document: { userId: 'owner', model: 'mock' },
    });
    expect(rows[0].source).toBe('[doc:d:c]');
  });
});
it('extrai PDF textual sintético em worker real', async () => {
  const stream = 'BT /F1 12 Tf 72 720 Td (Documento sintetico de teste) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const start = Buffer.byteLength(pdf);
  pdf +=
    'xref\n0 6\n0000000000 65535 f \n' +
    offsets
      .slice(1)
      .map((n) => String(n).padStart(10, '0') + ' 00000 n \n')
      .join('') +
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  expect(await extractDocument('teste.pdf', Buffer.from(pdf))).toContain(
    'Documento sintetico de teste',
  );
}, 15000);
