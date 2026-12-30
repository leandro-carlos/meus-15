import { expect, it } from 'vitest';
import { supplierInputSchema } from './index.js';

it('aceita os CNPJs alfanuméricos oficiais da Receita com e sem máscara', () => {
  for (const taxId of ['12.ABC.345/01DE-35', '12ABC34501DE35', '00.000.000/E08G-12', '00000000E08G12']) {
    expect(supplierInputSchema.safeParse({ name: 'Fornecedor', taxId }).success).toBe(true);
  }
});

it('normaliza letras minúsculas e rejeita formato ou dígitos verificadores inválidos', () => {
  expect(supplierInputSchema.parse({ name: 'Fornecedor', taxId: '12.abc.345/01de-35' }).taxId).toBe('12.ABC.345/01DE-35');
  for (const taxId of ['12.ABC.345/01DE-34', '00.000.000/E08G-13', '12ABC34501DE3A', '12ABC34501DE035', '12ABC34501D35', '12ABC345@1DE35', '00000000000000', '12ABC345000199']) {
    expect(supplierInputSchema.safeParse({ name: 'Fornecedor', taxId }).success).toBe(false);
  }
});
