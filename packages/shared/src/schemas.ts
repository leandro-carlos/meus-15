import { z } from 'zod';

export const PAYMENT_METHODS = ['pix', 'cash', 'credit', 'debit', 'boleto', 'transfer', 'other'] as const;
export const moneySchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Data inválida');
const optionalDate = dateSchema.nullable().optional().default(null);
const optionalText = z.string().trim().max(10000).optional().default('');
const name = z.string().trim().min(1, 'Informe o nome').max(200);
const id = z.string().min(1).max(100);
const method = z.enum(PAYMENT_METHODS).nullable().optional().default(null);
const schedulePart = z.object({ id: id.optional(), amount: moneySchema, dueDate: optionalDate });
export const scheduleInputSchema = z.object({ installments: z.array(schedulePart).min(1).max(600) });
export const itemInputSchema = z.object({
  type: z.enum(['service', 'product']), name, description: optionalText, notes: optionalText,
  categoryId: id.nullable().optional().default(null), supplierId: id.nullable().optional().default(null),
  quantity: z.number().finite().positive().max(Number.MAX_SAFE_INTEGER).default(1), unitAmount: moneySchema,
  contractedOn: optionalDate, deliveryOn: optionalDate,
  mode: z.enum(['cash', 'automatic', 'custom', 'unscheduled']),
  installmentCount: z.number().int().min(1).max(600).optional().default(1), firstDueDate: optionalDate,
  periodicity: z.enum(['weekly', 'fortnightly', 'monthly']).optional().default('monthly'),
  customInstallments: z.array(schedulePart.omit({ id: true })).max(600).optional().default([]),
  payImmediately: z.boolean().optional().default(false), creditTreatment: z.enum(['full', 'installments']).nullable().optional().default(null),
  paymentDate: optionalDate, paymentMethod: method,
}).superRefine((value, ctx) => {
  if (value.mode === 'automatic' && !value.firstDueDate) ctx.addIssue({ code: 'custom', path: ['firstDueDate'], message: 'Informe o primeiro vencimento' });
  if (value.mode === 'custom' && !value.customInstallments.length) ctx.addIssue({ code: 'custom', path: ['customInstallments'], message: 'Informe as parcelas' });
  if ((value.payImmediately || value.creditTreatment === 'full') && !value.paymentDate) ctx.addIssue({ code: 'custom', path: ['paymentDate'], message: 'Informe a data do pagamento' });
  if (value.creditTreatment && value.paymentMethod !== 'credit') ctx.addIssue({ code: 'custom', path: ['creditTreatment'], message: 'O tratamento de crédito exige cartão de crédito' });
  if (value.payImmediately && (value.mode !== 'cash' || value.creditTreatment === 'installments')) ctx.addIssue({ code: 'custom', path: ['payImmediately'], message: 'Pagamento imediato exige modalidade à vista' });
});
export const paymentInputSchema = z.object({
  amount: moneySchema.positive(), date: dateSchema, method,
  allocations: z.array(z.object({ installmentId: id, amount: moneySchema.positive() })).max(600).optional(),
  excessConfirmed: z.boolean().optional().default(false), excessReason: optionalText,
});
export const adjustmentInputSchema = z.object({
  kind: z.enum(['discount', 'addition']), amount: moneySchema.positive(), date: dateSchema,
  reason: z.string().trim().min(1, 'Informe o motivo').max(10000), strategy: z.enum(['proportional', 'last']),
  installments: z.array(schedulePart.extend({ id })).min(1).max(600).optional(),
});
export const cancellationInputSchema = z.object({ date: dateSchema, reason: z.string().trim().min(1).max(10000) });
export const refundInputSchema = cancellationInputSchema.extend({ amount: moneySchema.positive() });

function validTaxId(value: string) {
  const digits = value.replace(/[.\-/\s]/g, '');
  if (!/^(?:\d{11}|[A-Z\d]{12}\d{2})$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;
  const check = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) {
      const weight = digits.length === 11 ? length + 1 - i : (length - 1 - i) % 8 + 2;
      sum += (digits.charCodeAt(i) - 48) * weight;
    }
    const remainder = sum % 11;
    return Number(digits[length]) === (remainder < 2 ? 0 : 11 - remainder);
  };
  return check(digits.length - 2) && check(digits.length - 1);
}
export const supplierInputSchema = z.object({
  name, contactName: optionalText,
  phone: optionalText.refine(value => !value || (/^[+\d\s().-]+$/.test(value) && value.replace(/\D/g, '').length >= 10 && value.replace(/\D/g, '').length <= 15), 'Telefone inválido'),
  email: optionalText.refine(value => !value || z.string().email().safeParse(value).success, 'E-mail inválido'),
  instagram: optionalText.refine(value => !value || /^@?[a-zA-Z0-9._]{1,30}$/.test(value) || /^https:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]+\/?$/.test(value), 'Instagram inválido'),
  taxId: optionalText.transform(value => value.toUpperCase()).refine(value => !value || validTaxId(value), 'CPF ou CNPJ inválido'),
  address: optionalText, pixKey: optionalText, notes: optionalText,
});
export const categoryInputSchema = z.object({ name });
export const partyInputSchema = z.object({ name: z.string().trim().max(200), date: dateSchema.nullable() });
export const preferencesInputSchema = z.object({ theme: z.enum(['light', 'dark', 'system']), noticeDays: z.number().int().min(0).max(365), visibleWidgets: z.array(z.string().min(1).max(100)).max(30) });
export type ItemInput = z.input<typeof itemInputSchema>;
export type PaymentInput = z.input<typeof paymentInputSchema>;
export type AdjustmentInput = z.input<typeof adjustmentInputSchema>;
export type ScheduleInput = z.input<typeof scheduleInputSchema>;
export type SupplierInput = z.input<typeof supplierInputSchema>;
export type CategoryInput = z.input<typeof categoryInputSchema>;
export type PartyInput = z.input<typeof partyInputSchema>;
export type PreferencesInput = z.input<typeof preferencesInputSchema>;

export interface Allocation { installmentId: string; amount: number }
export interface Installment { id: string; order: number; amount: number; dueDate: string | null; cancelled: boolean }
export interface Payment { id: string; amount: number; date: string; method: string | null; allocations: Allocation[]; deletedAt: string | null; history: { at: string; operation: string; previous: Record<string, unknown> }[] }
export interface Adjustment { id: string; kind: 'discount' | 'addition'; amount: number; date: string; reason: string }
export interface Refund { id: string; amount: number; date: string; reason: string }
export interface Item {
  id: string; type: 'service' | 'product'; name: string; description: string; notes: string;
  categoryId: string | null; supplierId: string | null; quantity: number; unitAmount: number; originalAmount: number;
  contractedOn: string | null; deliveryOn: string | null; mode: 'cash' | 'automatic' | 'custom' | 'unscheduled';
  creditTreatment: 'full' | 'installments' | null; status: 'active' | 'cancelled';
  installments: Installment[]; payments: Payment[]; adjustments: Adjustment[];
  cancellation: { date: string; reason: string } | null; refunds: Refund[]; createdAt: string;
}
export type Supplier = z.output<typeof supplierInputSchema> & { id: string };
export type Category = { id: string; name: string };
