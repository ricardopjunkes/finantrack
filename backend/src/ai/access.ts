import { createHash } from 'node:crypto';
import type { PrismaClient } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
export const tokenHash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
export async function accessOwner(db: PrismaClient, token: string) {
  if (!/^[a-f0-9]{64}$/.test(token))
    throw new AppError(401, 'AI_TOKEN', 'Token de leitura inválido.');
  const row = await db.aiAccessToken.findUnique({
    where: { tokenHash: tokenHash(token) },
  });
  if (!row || row.expiresAt.getTime() <= Date.now())
    throw new AppError(
      401,
      'AI_TOKEN',
      'Token de leitura expirado ou revogado.',
    );
  return row.userId;
}
