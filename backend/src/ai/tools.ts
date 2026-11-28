import { z } from 'zod';
import type { PrismaClient } from '../generated/prisma/client.js';
import { FinanceService } from '../services/financeService.js';
import { AppError } from '../utils/AppError.js';
import type { Tool } from './provider.js';
const date = z.iso.date();
export const period = z
  .object({ from: date, to: date })
  .strict()
  .refine(
    (p) =>
      p.from <= p.to && Date.parse(p.to) - Date.parse(p.from) <= 366 * 86400000,
    'Período máximo: 366 dias.',
  );
export const calendar = z
  .object({
    month: z.number().int().min(1).max(12),
    year: z.number().int().min(2000).max(2100),
  })
  .strict();
export const toolNames = [
  'getFinancialSummary',
  'getMonthlyExpenses',
  'getIncomeByPeriod',
  'getExpensesByCategory',
  'compareFinancialPeriods',
  'getFinancialGoals',
  'getBudgetStatus',
  'getRecentTransactions',
] as const;
export type ToolName = (typeof toolNames)[number];
export function toolSchema(name: ToolName) {
  return name === 'getFinancialGoals'
    ? z.object({}).strict()
    : name === 'getBudgetStatus'
      ? calendar
      : period;
}
export const financialTools: Tool[] = toolNames.map((name) => ({
  type: 'function',
  function: {
    name,
    description: `Consultar ${name} na conta autenticada; valores em reais, cálculos do backend.`,
    parameters: z.toJSONSchema(toolSchema(name)),
  },
}));
export async function runFinancialTool(
  db: PrismaClient,
  userId: string,
  name: string,
  args: unknown,
) {
  if (!toolNames.includes(name as ToolName))
    throw new AppError(400, 'UNKNOWN_TOOL', 'Ferramenta não permitida.');
  const service = new FinanceService(db, userId);
  if (name === 'getFinancialGoals') {
    toolSchema('getFinancialGoals').parse(args);
    const rows = await service.goals();
    return rows.map((g) => ({
      name: g.name,
      targetAmount: g.targetAmount.toString(),
      currentAmount: g.currentAmount.toString(),
      percent: g.targetAmount.gt(0)
        ? g.currentAmount.mul(100).div(g.targetAmount).floor().toNumber()
        : 0,
      status: g.status,
      deadline: g.deadline,
    }));
  }
  if (name === 'getBudgetStatus') {
    const p = calendar.parse(args);
    return (await service.budgets(p.month, p.year)).map((row) => ({
      category: row.category.name,
      amount: row.amount,
      spent: row.spent,
      percent: row.percent,
      alert: row.alert,
      month: row.month,
      year: row.year,
    }));
  }
  const p = period.parse(args);
  if (name === 'getRecentTransactions')
    return db.transaction.findMany({
      where: {
        userId,
        date: {
          gte: new Date(p.from + 'T00:00:00Z'),
          lte: new Date(p.to + 'T00:00:00Z'),
        },
      },
      select: {
        date: true,
        amount: true,
        type: true,
        category: { select: { name: true } },
      },
      orderBy: { date: 'desc' },
      take: 10,
    });
  const report = await service.report(p.from, p.to);
  if (name === 'getExpensesByCategory')
    return { from: p.from, to: p.to, categories: report.spending };
  if (name === 'getMonthlyExpenses')
    return { from: p.from, to: p.to, monthly: report.monthly };
  if (name === 'getIncomeByPeriod')
    return { from: p.from, to: p.to, income: report.income };
  return report;
}
