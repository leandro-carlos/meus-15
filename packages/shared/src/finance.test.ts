import { describe, expect, it } from 'vitest';
import { addRefund, applyAdjustment, cancelItem, correctPayment, createItem, dashboard, deletePayment, installmentBalance, installmentStatus, itemInputSchema, paymentInputSchema, previewAdjustment, recordPayment, removeDueDate, setSchedule, suggestAllocation, summarizeItem, supplierInputSchema } from './index.js';

const base = { type: 'product' as const, name: 'Lembrancinhas', quantity: 1, unitAmount: 150000, mode: 'automatic' as const, installmentCount: 3, firstDueDate: '2027-01-31', periodicity: 'monthly' as const };
const make = (overrides = {}) => createItem({ ...base, ...overrides });
const pay = (item: ReturnType<typeof make>, amount: number, extra = {}) => recordPayment(item, { amount, date: '2027-01-10', ...extra });

describe('cadastro e programação', () => {
  it('calcula quantidade decimal uma vez e aceita vínculos vazios', () => {
    const item = make({ quantity: 1.25, unitAmount: 101, mode: 'unscheduled' });
    expect(item.originalAmount).toBe(126);
    expect(item.categoryId).toBeNull();
    expect(item.supplierId).toBeNull();
    expect(item.installments[0]?.dueDate).toBeNull();
  });
  it('divide centavos sem perda e mantém dia de origem após fevereiro', () => {
    const item = make({ unitAmount: 100 });
    expect(item.installments.map(p => p.amount)).toEqual([34, 33, 33]);
    expect(item.installments.map(p => p.dueDate)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });
  it('gera semanas e quinzenas por calendário', () => {
    expect(make({ periodicity: 'weekly' }).installments[1]?.dueDate).toBe('2027-02-07');
    expect(make({ periodicity: 'fortnightly' }).installments[1]?.dueDate).toBe('2027-02-14');
  });
  it('suporta personalizado e rejeita soma diferente do contrato', () => {
    expect(make({ mode: 'custom', customInstallments: [{ amount: 50000, dueDate: null }, { amount: 100000, dueDate: '2027-03-01' }] }).installments).toHaveLength(2);
    expect(() => make({ mode: 'custom', customInstallments: [{ amount: 1, dueDate: null }] })).toThrow();
  });
  it('conta vista imediata e crédito integral exatamente uma vez', () => {
    const cash = make({ mode: 'cash', payImmediately: true, paymentDate: '2027-01-01' });
    const credit = make({ creditTreatment: 'full', paymentDate: '2027-01-01', paymentMethod: 'credit' });
    expect(summarizeItem(cash).paid).toBe(150000);
    expect(summarizeItem(credit).paid).toBe(150000);
    expect(credit.payments).toHaveLength(1);
    expect(summarizeItem(make({ creditTreatment: 'installments', paymentMethod: 'credit' })).paid).toBe(0);
  });
  it('valida datas reais, centavos seguros e dados de fornecedor', () => {
    expect(itemInputSchema.safeParse({ ...base, firstDueDate: '2027-02-30' }).success).toBe(false);
    expect(itemInputSchema.safeParse({ ...base, unitAmount: 0.5 }).success).toBe(false);
    expect(() => make({ quantity: Number.MAX_SAFE_INTEGER, unitAmount: 2 })).toThrow();
    expect(paymentInputSchema.safeParse({ amount: -1, date: '2027-01-01' }).success).toBe(false);
    expect(supplierInputSchema.safeParse({ name: 'Ana', taxId: '111.111.111-11' }).success).toBe(false);
    expect(supplierInputSchema.safeParse({ name: 'Ana', taxId: '529.982.247-25', email: 'ana@example.com' }).success).toBe(true);
    expect(supplierInputSchema.safeParse({ name: 'Ana', email: 'inválido' }).success).toBe(false);
  });
});

describe('pagamentos e histórico', () => {
  it('distribui 120000 em três parcelas de 50000 e remove só vencimento', () => {
    const original = make();
    const paid = pay(original, 120000);
    expect(paid.installments.map(p => installmentBalance(paid, p.id))).toEqual([0, 0, 30000]);
    expect(summarizeItem(paid).paid).toBe(120000);
    const last = paid.installments[2]!;
    const undated = removeDueDate(paid, last.id);
    expect(installmentStatus(undated, last.id, '2028-01-01', 7)).toBe('undated');
    expect(undated.payments).toEqual(paid.payments);
    expect(summarizeItem(undated).balance).toBe(30000);
    expect(original.payments).toHaveLength(0);
  });
  it('prioriza datas e depois ordem sem data', () => {
    const item = make({ mode: 'custom', customInstallments: [{ amount: 50000, dueDate: null }, { amount: 50000, dueDate: '2027-03-01' }, { amount: 50000, dueDate: '2027-02-01' }] });
    expect(suggestAllocation(item, 120000).map(a => a.installmentId)).toEqual([item.installments[2]!.id, item.installments[1]!.id, item.installments[0]!.id]);
  });
  it('valida soma, vínculos, duplicados e limite por parcela', () => {
    const item = make();
    for (const allocations of [[{ installmentId: 'missing', amount: 100 }], [{ installmentId: item.installments[0]!.id, amount: 99 }], [{ installmentId: item.installments[0]!.id, amount: 60000 }], [{ installmentId: item.installments[0]!.id, amount: 50 }, { installmentId: item.installments[0]!.id, amount: 50 }]]) {
      expect(() => pay(item, allocations[0]!.amount === 60000 ? 60000 : 100, { allocations })).toThrow();
    }
  });
  it('corrige e exclui logicamente preservando versões', () => {
    const item = pay(make(), 150000);
    const id = item.payments[0]!.id;
    const corrected = correctPayment(item, id, { amount: 15000, date: '2027-01-11' });
    expect(summarizeItem(corrected).paid).toBe(15000);
    expect(corrected.payments[0]!.history[0]!.previous.amount).toBe(150000);
    const deleted = deletePayment(corrected, id);
    expect(summarizeItem(deleted).paid).toBe(0);
    expect(deleted.payments[0]!.deletedAt).toBeTruthy();
    expect(deleted.payments[0]!.history).toHaveLength(2);
    expect(() => correctPayment(deleted, id, { amount: 1, date: '2027-01-11' })).toThrow();
  });
  it('excedente exige confirmação e motivo e é atômico', () => {
    const item = pay(make(), 100000);
    expect(() => pay(item, 60000)).toThrow();
    expect(() => pay(item, 60000, { excessConfirmed: true })).toThrow();
    expect(() => pay(item, 60000, { excessConfirmed: true, excessReason: 'Entrega', allocations: [{ installmentId: 'missing', amount: 60000 }] })).toThrow();
    expect(item.adjustments).toHaveLength(0);
    const updated = pay(item, 60000, { excessConfirmed: true, excessReason: 'Entrega' });
    expect(updated.adjustments[0]?.amount).toBe(10000);
    expect(summarizeItem(updated)).toMatchObject({ final: 160000, paid: 160000, balance: 0 });
  });
  it('programa saldo preservando a parcela paga e seus vínculos', () => {
    const item = pay(make({ mode: 'unscheduled' }), 50000);
    const updated = setSchedule(item, [{ amount: 50000, dueDate: '2027-02-01' }, { amount: 50000, dueDate: '2027-03-01' }]);
    expect(updated.installments[0]).toMatchObject({ id: item.installments[0]!.id, amount: 50000 });
    expect(updated.payments).toEqual(item.payments);
    expect(summarizeItem(updated).balance).toBe(100000);
    expect(() => setSchedule(item, [{ id: item.installments[0]!.id, amount: 100, dueDate: null }])).toThrow();
  });
});

describe('ajustes e cancelamento', () => {
  const adjustment = { kind: 'discount' as const, amount: 60000, date: '2027-01-01', reason: 'Negociação', strategy: 'proportional' as const };
  it('propõe proporcional e últimas parcelas sem alterar original', () => {
    const item = make({ unitAmount: 600000 });
    expect(previewAdjustment(item, adjustment).map(p => p.amount)).toEqual([180000, 180000, 180000]);
    expect(previewAdjustment(item, { ...adjustment, strategy: 'last' }).map(p => p.amount)).toEqual([200000, 200000, 140000]);
    expect(applyAdjustment(item, adjustment).originalAmount).toBe(600000);
  });
  it('preserva valores pagos e rejeita contrato abaixo do pago', () => {
    const item = pay(make(), 120000);
    const updated = applyAdjustment(item, { ...adjustment, amount: 30000 });
    expect(updated.installments.map(p => p.amount)).toEqual([50000, 50000, 20000]);
    expect(summarizeItem(updated).balance).toBe(0);
    expect(() => applyAdjustment(item, { ...adjustment, amount: 30001 })).toThrow();
  });
  it('valida edição manual da proposta', () => {
    const item = make();
    expect(() => applyAdjustment(item, { ...adjustment, installments: item.installments })).toThrow();
    const proposal = previewAdjustment(item, adjustment);
    expect(summarizeItem(applyAdjustment(item, { ...adjustment, installments: proposal })).final).toBe(90000);
  });
  it('cancelamento zera dívida e avisos, devolução limita a perda', () => {
    const item = cancelItem(pay(make(), 100000), { date: '2027-01-11', reason: 'Cancelado' });
    expect(summarizeItem(item)).toMatchObject({ balance: 0, loss: 100000 });
    expect(installmentStatus(item, item.installments[0]!.id, '2028-01-01', 7)).toBe('cancelled');
    const refunded = addRefund(item, { amount: 60000, date: '2027-01-12', reason: 'Recebido' });
    expect(summarizeItem(refunded).loss).toBe(40000);
    expect(() => addRefund(refunded, { amount: 40001, date: '2027-01-12', reason: 'Recebido' })).toThrow();
    expect(() => pay(item, 1)).toThrow();
    expect(() => addRefund(make(), { amount: 1, date: '2027-01-12', reason: 'Recebido' })).toThrow();
    expect(() => deletePayment(refunded, refunded.payments[0]!.id)).toThrow();
  });
});

describe('painel e avisos', () => {
  it('cobre as seis situações de parcela aberta/quitada', () => {
    const item = make({ mode: 'custom', unitAmount: 600, customInstallments: [null, '2027-01-01', '2027-01-10', '2027-01-20', '2027-02-01', '2026-01-01'].map(dueDate => ({ amount: 100, dueDate })) });
    const paid = pay(item, 100, { allocations: [{ installmentId: item.installments[5]!.id, amount: 100 }] });
    expect(paid.installments.map(p => installmentStatus(paid, p.id, '2027-01-10', 15))).toEqual(['undated', 'overdue', 'today', 'soon', 'open', 'paid']);
  });
  it('painel vazio não divide por zero e inclui os quatro gráficos', () => {
    const result = dashboard([], [], [], '2027-01-10', 7);
    expect(result.totals.percentPaid).toBe(0);
    expect(Object.keys(result.charts)).toEqual(['byCategory', 'monthlyPayments', 'paidEvolution', 'forecast']);
  });
  it('separa cancelados e meses sem imputar parcelas sem data', () => {
    const active = pay(make(), 10000);
    const cancelled = addRefund(cancelItem(pay(make(), 100000), { date: '2027-01-11', reason: 'Cancelado' }), { amount: 60000, date: '2027-01-12', reason: 'Recebido' });
    const result = dashboard([active, cancelled, make({ mode: 'unscheduled', unitAmount: 10000 })], [], [{ id: 'x', name: 'Ana' }], '2027-01-10', 7);
    expect(result.totals).toMatchObject({ contracted: 160000, paid: 10000, balance: 150000, loss: 40000, refunded: 60000 });
    expect(result.commitments).toMatchObject({ thisMonth: 40000, nextMonth: 50000 });
    expect(result.charts.forecast.reduce((sum, row) => sum + row.amount, 0)).toBe(140000);
    expect(result.charts.monthlyPayments).toEqual([{ month: '2027-01', amount: 10000 }]);
  });
});
