import { adjustmentInputSchema, cancellationInputSchema, dateSchema, itemInputSchema, paymentInputSchema, refundInputSchema, scheduleInputSchema, type AdjustmentInput, type Allocation, type Category, type Installment, type Item, type ItemInput, type Payment, type PaymentInput, type ScheduleInput } from './schemas.js';

const uuid = () => globalThis.crypto.randomUUID();
const now = () => new Date().toISOString();
function requireThat(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
function cents(value: number) { requireThat(Number.isSafeInteger(value) && value >= 0, 'Valor monetário inválido ou fora do limite'); return value; }
function sum(values: number[]) { return values.reduce((total, value) => cents(total + cents(value)), 0); }
function extendedAmount(quantity: number, unitAmount: number) {
  const [coefficient, exponent = '0'] = quantity.toString().split('e');
  const [whole, fraction = ''] = coefficient!.split('.');
  const scale = fraction.length - Number(exponent);
  const product = BigInt(whole! + fraction) * BigInt(unitAmount);
  if (scale <= 0) return cents(Number(product * 10n ** BigInt(-scale)));
  const divisor = 10n ** BigInt(scale);
  return cents(Number((product * 2n + divisor) / (divisor * 2n)));
}
function active(item: Item) { requireThat(item.status === 'active', 'O item está cancelado'); }
const validPayments = (item: Item) => item.payments.filter(payment => !payment.deletedAt);
const allocated = (item: Item, id: string) => sum(validPayments(item).flatMap(payment => payment.allocations.filter(part => part.installmentId === id).map(part => part.amount)));
const byDueDate = (a: Installment, b: Installment) => (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99') || a.order - b.order;

export function summarizeItem(item: Item) {
  const discounts = sum(item.adjustments.filter(a => a.kind === 'discount').map(a => a.amount));
  const additions = sum(item.adjustments.filter(a => a.kind === 'addition').map(a => a.amount));
  const final = cents(cents(item.originalAmount + additions) - discounts);
  const paid = sum(validPayments(item).map(payment => payment.amount));
  const refunded = sum(item.refunds.map(refund => refund.amount));
  requireThat(paid <= final && refunded <= paid, 'O valor pago ou devolvido excede o permitido');
  return { original: item.originalAmount, final, paid, balance: item.status === 'cancelled' ? 0 : final - paid, discounts, additions, refunded, loss: item.status === 'cancelled' ? paid - refunded : 0 };
}
export function installmentBalance(item: Item, installmentId: string) {
  const installment = item.installments.find(p => p.id === installmentId);
  requireThat(installment, 'Parcela não encontrada');
  const balance = cents(installment.amount - allocated(item, installmentId));
  return item.status === 'cancelled' || installment.cancelled ? 0 : balance;
}
export function installmentStatus(item: Item, id: string, today: string, noticeDays: number): 'paid' | 'undated' | 'overdue' | 'today' | 'soon' | 'open' | 'cancelled' {
  dateSchema.parse(today);
  requireThat(Number.isInteger(noticeDays) && noticeDays >= 0, 'Antecedência inválida');
  const installment = item.installments.find(p => p.id === id);
  requireThat(installment, 'Parcela não encontrada');
  if (item.status === 'cancelled' || installment.cancelled) return 'cancelled';
  if (installmentBalance(item, id) === 0) return 'paid';
  if (!installment.dueDate) return 'undated';
  if (installment.dueDate < today) return 'overdue';
  if (installment.dueDate === today) return 'today';
  return (Date.parse(installment.dueDate) - Date.parse(today)) / 86400000 <= noticeDays ? 'soon' : 'open';
}
function validate(item: Item) {
  const summary = summarizeItem(item);
  const ids = new Set(item.installments.map(part => part.id));
  requireThat(ids.size === item.installments.length, 'Parcelas repetidas');
  requireThat(sum(item.installments.map(part => part.amount)) === summary.final, 'A soma das parcelas deve corresponder ao valor final');
  for (const payment of validPayments(item)) {
    requireThat(sum(payment.allocations.map(part => part.amount)) === payment.amount, 'A distribuição deve corresponder ao pagamento');
    requireThat(new Set(payment.allocations.map(part => part.installmentId)).size === payment.allocations.length, 'Distribuição com parcela repetida');
    requireThat(payment.allocations.every(part => ids.has(part.installmentId)), 'Parcela de outro item ou inexistente');
  }
  for (const part of item.installments) cents(part.amount - allocated(item, part.id));
  return item;
}
function split(amount: number, weights: number[]) {
  const total = sum(weights);
  if (!weights.length) { requireThat(amount === 0, 'Não há parcelas disponíveis'); return []; }
  const integerAmount = BigInt(cents(amount));
  const divisor = BigInt(total || weights.length);
  const values = weights.map(weight => Number(integerAmount * BigInt(total ? weight : 1) / divisor));
  let remainder = amount - sum(values);
  for (let i = 0; remainder > 0; i = (i + 1) % values.length) { values[i] = values[i]! + 1; remainder--; }
  return values;
}
function shiftedDate(first: string, index: number, period: 'weekly' | 'fortnightly' | 'monthly') {
  const date = new Date(`${first}T00:00:00Z`);
  if (period === 'monthly') {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + index);
    const end = new Date(date.getTime());
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    date.setUTCDate(Math.min(day, end.getUTCDate()));
  } else date.setUTCDate(date.getUTCDate() + index * (period === 'weekly' ? 7 : 14));
  const result = date.toISOString().slice(0, 10);
  return dateSchema.parse(result);
}
export function createItem(input: ItemInput, id: string = uuid()): Item {
  const data = itemInputSchema.parse(input);
  const originalAmount = extendedAmount(data.quantity, data.unitAmount);
  let parts: { amount: number; dueDate: string | null }[];
  if (data.mode === 'custom') parts = data.customInstallments;
  else if (data.mode === 'automatic') parts = split(originalAmount, Array.from({ length: data.installmentCount }, () => 1)).map((amount, index) => ({ amount, dueDate: shiftedDate(data.firstDueDate!, index, data.periodicity) }));
  else parts = [{ amount: originalAmount, dueDate: data.mode === 'cash' ? data.firstDueDate : null }];
  const item: Item = {
    id, type: data.type, name: data.name, description: data.description, notes: data.notes,
    categoryId: data.categoryId, supplierId: data.supplierId, quantity: data.quantity, unitAmount: data.unitAmount, originalAmount,
    contractedOn: data.contractedOn, deliveryOn: data.deliveryOn, mode: data.mode, creditTreatment: data.creditTreatment,
    status: 'active', installments: parts.map((part, order) => ({ ...part, id: uuid(), order: order + 1, cancelled: false })),
    payments: [], adjustments: [], cancellation: null, refunds: [], createdAt: now(),
  };
  validate(item);
  return (data.payImmediately || data.creditTreatment === 'full') && originalAmount > 0
    ? recordPayment(item, { amount: originalAmount, date: data.paymentDate!, method: data.paymentMethod }) : item;
}
export function suggestAllocation(item: Item, amount: number): Allocation[] {
  active(item);
  cents(amount);
  requireThat(amount <= summarizeItem(item).balance, 'Pagamento excede o saldo');
  let remaining = amount;
  const allocations: Allocation[] = [];
  for (const part of [...item.installments].filter(part => !part.cancelled).sort(byDueDate)) {
    const applied = Math.min(remaining, installmentBalance(item, part.id));
    if (applied > 0) allocations.push({ installmentId: part.id, amount: applied });
    remaining -= applied;
  }
  requireThat(remaining === 0, 'Saldo sem parcelas disponíveis');
  return allocations;
}
export function previewAdjustment(item: Item, input: AdjustmentInput): Installment[] {
  active(item);
  const data = adjustmentInputSchema.parse(input);
  const summary = summarizeItem(item);
  const final = cents(summary.final + (data.kind === 'addition' ? data.amount : -data.amount));
  requireThat(final >= summary.paid, 'O desconto não pode reduzir o contrato abaixo do valor pago');
  const pending = item.installments.filter(part => !part.cancelled && installmentBalance(item, part.id) > 0);
  if (data.kind === 'addition' && !pending.length) {
    const last = item.installments.at(-1);
    requireThat(last && !last.cancelled, 'Não há parcelas disponíveis');
    return item.installments.map(part => part.id === last.id ? { ...part, amount: cents(part.amount + data.amount) } : { ...part });
  }
  const balances = new Map(pending.map(part => [part.id, installmentBalance(item, part.id)]));
  if (data.strategy === 'proportional') {
    const values = split(final - summary.paid, pending.map(part => balances.get(part.id)!));
    pending.forEach((part, index) => balances.set(part.id, values[index]!));
  } else {
    let difference = data.amount;
    for (const part of [...pending].sort(byDueDate).reverse()) {
      const balance = balances.get(part.id)!;
      const change = data.kind === 'addition' ? difference : Math.min(balance, difference);
      balances.set(part.id, balance + (data.kind === 'addition' ? change : -change));
      difference -= change;
      if (!difference) break;
    }
    requireThat(!difference, 'Ajuste excede o saldo disponível');
  }
  return item.installments.map(part => ({ ...part, amount: balances.has(part.id) ? cents(allocated(item, part.id) + balances.get(part.id)!) : part.amount }));
}
export function applyAdjustment(item: Item, input: AdjustmentInput): Item {
  const data = adjustmentInputSchema.parse(input);
  const proposed = previewAdjustment(item, input);
  let installments = proposed;
  if (data.installments) {
    requireThat(data.installments.length === item.installments.length && new Set(data.installments.map(part => part.id)).size === item.installments.length, 'A proposta deve preservar todas as parcelas');
    installments = item.installments.map(part => {
      const edited = data.installments!.find(candidate => candidate.id === part.id);
      requireThat(edited, 'Parcela não encontrada na proposta');
      return { ...part, amount: edited.amount, dueDate: edited.dueDate };
    });
  }
  return validate({ ...item, installments, adjustments: [...item.adjustments, { id: uuid(), kind: data.kind, amount: data.amount, date: data.date, reason: data.reason }] });
}
export function recordPayment(item: Item, input: PaymentInput): Item {
  active(item);
  const data = paymentInputSchema.parse(input);
  let updated = item;
  const excess = data.amount - summarizeItem(item).balance;
  if (excess > 0) {
    requireThat(data.excessConfirmed && data.excessReason, `O pagamento excede o saldo em ${excess} centavos; confirme o acréscimo e informe o motivo`);
    updated = applyAdjustment(item, { kind: 'addition', amount: excess, date: data.date, reason: data.excessReason, strategy: 'last' });
  }
  const allocations = data.allocations ?? suggestAllocation(updated, data.amount);
  requireThat(allocations.every(part => !updated.installments.find(candidate => candidate.id === part.installmentId)?.cancelled), 'Não é possível pagar parcela cancelada');
  const payment: Payment = { id: uuid(), amount: data.amount, date: data.date, method: data.method, allocations: allocations.map(part => ({ ...part })), deletedAt: null, history: [] };
  return validate({ ...updated, payments: [...updated.payments, payment] });
}
function paymentVersion(payment: Payment) { return { amount: payment.amount, date: payment.date, method: payment.method, allocations: payment.allocations.map(part => ({ ...part })), deletedAt: payment.deletedAt }; }
export function correctPayment(item: Item, paymentId: string, input: PaymentInput): Item {
  active(item);
  const payment = item.payments.find(candidate => candidate.id === paymentId && !candidate.deletedAt);
  requireThat(payment, 'Pagamento válido não encontrado');
  const without = { ...item, payments: item.payments.filter(candidate => candidate.id !== paymentId) };
  const updated = recordPayment(without, input);
  const replacement = updated.payments.at(-1)!;
  return validate({ ...updated, payments: item.payments.map(candidate => candidate.id === paymentId ? { ...replacement, id: payment.id, history: [...payment.history, { at: now(), operation: 'correct', previous: paymentVersion(payment) }] } : candidate) });
}
export function deletePayment(item: Item, paymentId: string): Item {
  const payment = item.payments.find(candidate => candidate.id === paymentId && !candidate.deletedAt);
  requireThat(payment, 'Pagamento válido não encontrado');
  const at = now();
  return validate({ ...item, payments: item.payments.map(candidate => candidate.id === paymentId ? { ...candidate, deletedAt: at, history: [...candidate.history, { at, operation: 'delete', previous: paymentVersion(candidate) }] } : candidate) });
}
export function setSchedule(item: Item, installments: ScheduleInput['installments']): Item {
  active(item);
  const data = scheduleInputSchema.parse({ installments }).installments;
  const existingIds = data.flatMap(part => part.id ? [part.id] : []);
  requireThat(new Set(existingIds).size === existingIds.length && existingIds.every(id => item.installments.some(part => part.id === id)), 'Identificador de parcela inválido ou repetido');
  const retained = item.installments.filter(part => allocated(item, part.id) > 0 && !existingIds.includes(part.id)).map(part => ({ ...part, amount: allocated(item, part.id) }));
  const requested = data.map(part => ({ id: part.id ?? uuid(), amount: part.amount, dueDate: part.dueDate, order: 0, cancelled: false }));
  return validate({ ...item, installments: [...retained, ...requested].map((part, order) => ({ ...part, order: order + 1 })) });
}
export function removeDueDate(item: Item, installmentId: string): Item {
  requireThat(item.installments.some(part => part.id === installmentId), 'Parcela não encontrada');
  return { ...item, installments: item.installments.map(part => part.id === installmentId ? { ...part, dueDate: null } : part) };
}
export function cancelItem(item: Item, input: { date: string; reason: string }): Item {
  active(item);
  const cancellation = cancellationInputSchema.parse(input);
  return validate({ ...item, status: 'cancelled', cancellation, installments: item.installments.map(part => ({ ...part, cancelled: true })) });
}
export function addRefund(item: Item, input: { amount: number; date: string; reason: string }): Item {
  requireThat(item.status === 'cancelled', 'Devoluções exigem um item cancelado');
  const data = refundInputSchema.parse(input);
  return validate({ ...item, refunds: [...item.refunds, { ...data, id: uuid() }] });
}

export function dashboard(items: Item[], categories: Category[], suppliers: { id: string; name: string }[], today: string, noticeDays: number) {
  dateSchema.parse(today);
  const activeItems = items.filter(item => item.status === 'active');
  const summaries = activeItems.map(summarizeItem);
  const contracted = sum(summaries.map(row => row.final));
  const paid = sum(summaries.map(row => row.paid));
  const allSummaries = items.map(summarizeItem);
  const totals = { contracted, paid, balance: contracted - paid, percentPaid: contracted > 0 ? paid / contracted * 100 : 0, discounts: sum(summaries.map(row => row.discounts)), additions: sum(summaries.map(row => row.additions)), refunded: sum(allSummaries.map(row => row.refunded)), loss: sum(allSummaries.map(row => row.loss)) };
  const upcoming = activeItems.flatMap(item => item.installments.filter(part => part.dueDate && installmentBalance(item, part.id) > 0 && !part.cancelled).map(part => ({ itemId: item.id, itemName: item.name, installmentId: part.id, dueDate: part.dueDate!, balance: installmentBalance(item, part.id), status: installmentStatus(item, part.id, today, noticeDays) }))).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const thisMonth = today.slice(0, 7);
  const next = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const nextMonth = next.toISOString().slice(0, 7);
  const commitments = { overdue: sum(upcoming.filter(row => row.status === 'overdue').map(row => row.balance)), today: sum(upcoming.filter(row => row.status === 'today').map(row => row.balance)), thisMonth: sum(upcoming.filter(row => row.dueDate.startsWith(thisMonth)).map(row => row.balance)), nextMonth: sum(upcoming.filter(row => row.dueDate.startsWith(nextMonth)).map(row => row.balance)), upcoming };
  const counts = { services: items.filter(item => item.type === 'service').length, products: items.filter(item => item.type === 'product').length, suppliers: suppliers.length, paid: summaries.filter(row => row.balance === 0).length, pending: summaries.filter(row => row.balance > 0).length, cancelled: items.length - activeItems.length };
  const group = (rows: { key: string; amount: number }[]) => {
    const grouped = new Map<string, number>();
    for (const row of rows) grouped.set(row.key, cents((grouped.get(row.key) ?? 0) + row.amount));
    return [...grouped].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }));
  };
  const categoryTotals = new Map<string | null, number>();
  for (const item of activeItems) categoryTotals.set(item.categoryId, cents((categoryTotals.get(item.categoryId) ?? 0) + summarizeItem(item).final));
  const byCategory = [...categoryTotals].map(([id, amount]) => ({ id, name: categories.find(category => category.id === id)?.name ?? 'Sem categoria', amount }));
  const monthlyPayments = group(activeItems.flatMap(item => validPayments(item).map(payment => ({ key: payment.date.slice(0, 7), amount: payment.amount }))));
  let cumulative = 0;
  const paidEvolution = monthlyPayments.map(row => ({ month: row.month, amount: cumulative = cents(cumulative + row.amount) }));
  const forecast = group(upcoming.filter(row => row.dueDate >= today).map(row => ({ key: row.dueDate.slice(0, 7), amount: row.balance })));
  return { totals, commitments, counts, charts: { byCategory, monthlyPayments, paidEvolution, forecast } };
}
export type Dashboard = ReturnType<typeof dashboard>;
