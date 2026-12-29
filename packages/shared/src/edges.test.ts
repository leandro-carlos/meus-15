import { expect, it } from 'vitest';
import { applyAdjustment, createItem, dashboard, recordPayment, summarizeItem } from './index.js';

const input = { type: 'service' as const, name: 'Buffet', quantity: 1, unitAmount: 10000, mode: 'automatic' as const, installmentCount: 3, firstDueDate: '2028-01-31' };

it('arredonda quantidade decimal sem erro binário no meio centavo', () => {
  expect(createItem({ ...input, quantity: 1.005, unitAmount: 100 }).originalAmount).toBe(101);
});

it('previsão futura exclui vencimentos atrasados e mantém indicador separado', () => {
  const item = createItem(input);
  const result = dashboard([item], [], [], '2028-02-15', 7);
  expect(result.commitments.overdue).toBe(3334);
  expect(result.charts.forecast).toEqual([{ month: '2028-02', amount: 3333 }, { month: '2028-03', amount: 3333 }]);
});

it('rejeita crédito parcelado com opção de quitação imediata', () => {
  expect(() => createItem({ ...input, mode: 'cash', payImmediately: true, creditTreatment: 'installments', paymentMethod: 'credit', paymentDate: '2028-01-01' })).toThrow();
});

it('mantém invariantes em remainders e renegociação com pagamentos parciais', () => {
  for (let total = 1; total <= 40; total++) {
    const item = createItem({ ...input, unitAmount: total, installmentCount: 7 });
    const paid = Math.floor(total / 2);
    const updated = paid ? recordPayment(item, { amount: paid, date: '2028-01-01' }) : item;
    for (const strategy of ['proportional', 'last'] as const) {
      const changed = applyAdjustment(updated, { kind: 'discount', amount: total - paid, date: '2028-01-01', reason: 'Quitação', strategy });
      expect(summarizeItem(changed)).toMatchObject({ final: paid, paid, balance: 0 });
      expect(changed.installments.reduce((sum, part) => sum + part.amount, 0)).toBe(paid);
    }
  }
});
