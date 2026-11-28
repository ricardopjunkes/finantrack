import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { PrismaClient } from '../generated/prisma/client.js';
import { accessOwner } from './access.js';
import { calendar, period } from './tools.js';
import { FinanceService } from '../services/financeService.js';
export function integrationRoutes(db: PrismaClient) {
  const router = Router();
  router.use(async (req, res, next) => {
    res.locals.aiOwner = await accessOwner(
      db,
      (req.get('Authorization') || '').replace(/^Bearer /, ''),
    );
    next();
  });
  router.use(
    rateLimit({
      windowMs: 60000,
      limit: 10,
      keyGenerator: (_req, res) => String(res.locals.aiOwner),
      message: {
        error: {
          code: 'AUTOMATION_LIMIT',
          message: 'Limite de consultas atingido.',
        },
      },
    }),
  );
  router.get('/financial-report', async (req, res) => {
    const p = period.parse(req.query);
    const finance = new FinanceService(db, String(res.locals.aiOwner));
    res.json({ data: await finance.report(p.from, p.to) });
  });
  router.get('/budget-status', async (req, res) => {
    const p = calendar.parse({
      month: Number(req.query.month),
      year: Number(req.query.year),
    });
    res.json({
      data: await new FinanceService(db, String(res.locals.aiOwner)).budgets(
        p.month,
        p.year,
      ),
    });
  });
  router.get('/goals', async (_req, res) =>
    res.json({
      data: await new FinanceService(db, String(res.locals.aiOwner)).goals(),
    }),
  );
  return router;
}
