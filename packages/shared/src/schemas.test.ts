import { expect, it } from 'vitest';
import { categoryInputSchema, partyInputSchema, preferencesInputSchema, supplierInputSchema } from './index.js';

it('aceita CPF e CNPJ numéricos com ou sem máscara e rejeita dígitos incorretos', () => {
  for (const taxId of ['52998224725', '529.982.247-25', '04252011000110', '04.252.011/0001-10', '']) {
    expect(supplierInputSchema.safeParse({ name: 'Fornecedor', taxId }).success).toBe(true);
  }
  for (const taxId of ['52998224724', '04252011000111', '00000000000000', '12ABC345000199']) {
    expect(supplierInputSchema.safeParse({ name: 'Fornecedor', taxId }).success).toBe(false);
  }
});

it('valida contatos preenchidos sem exigir dados opcionais', () => {
  expect(supplierInputSchema.parse({ name: ' Maria ' })).toMatchObject({ name: 'Maria', email: '', phone: '', taxId: '' });
  expect(supplierInputSchema.safeParse({ name: 'Maria', phone: '(11) 99999-9999', instagram: '@maria.festas' }).success).toBe(true);
  expect(supplierInputSchema.safeParse({ name: 'Maria', phone: 'abc11999999999' }).success).toBe(false);
  expect(supplierInputSchema.safeParse({ name: 'Maria', instagram: 'javascript:alert(1)' }).success).toBe(false);
});

it('permite festa inicialmente vazia e valida preferências persistidas', () => {
  expect(partyInputSchema.parse({ name: '', date: null })).toEqual({ name: '', date: null });
  expect(preferencesInputSchema.safeParse({ theme: 'system', noticeDays: 7, visibleWidgets: [] }).success).toBe(true);
  expect(preferencesInputSchema.safeParse({ theme: 'system', noticeDays: -1, visibleWidgets: [] }).success).toBe(false);
  expect(categoryInputSchema.safeParse({ name: '  ' }).success).toBe(false);
});
