import { describe, expect, it } from "vitest";
import {
  addRefund,
  cancelItem,
  createItem,
  recordPayment,
  supplierInputSchema,
} from "@meus-15/shared";
import { readSheet } from "read-excel-file/node";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { unzipSync, strFromU8 } from "fflate";
import {
  buildItemsReport,
  createItemsPdf,
  createItemsXlsx,
} from "./items-export";

const make = (name = "Decoração e música") =>
  createItem({
    name,
    type: "service",
    mode: "unscheduled",
    unitAmount: 123456,
  });
const paid = recordPayment(make(), { amount: 23456, date: "2026-12-30" });
const cancelled = addRefund(
  cancelItem(
    recordPayment(make("Cancelado"), { amount: 10000, date: "2026-12-30" }),
    { date: "2026-12-30", reason: "Teste" },
  ),
  { date: "2026-12-30", reason: "Teste", amount: 5000 },
);
const supplier = {
  ...supplierInputSchema.parse({ name: "Ateliê da Ana", phone: "01123456789" }),
  id: "supplier",
};
const report = buildItemsReport(
  [
    { ...paid, categoryId: "category", supplierId: supplier.id },
    cancelled,
    make("=SUM(1,1)"),
  ],
  [{ id: "category", name: "Decoração" }],
  [supplier],
  new URLSearchParams("q=Decoração&categoryId=category&supplierId=supplier"),
);

describe("exportação de serviços e produtos", () => {
  it("preserva valores e vínculos opcionais, separando cancelados dos totais ativos", () => {
    expect(report.filters).toBe(
      "Busca: Decoração · Categoria: Decoração · Fornecedor: Ateliê da Ana",
    );
    expect(report.rows[0]).toEqual([
      "Decoração e música",
      "Serviço",
      "Ateliê da Ana",
      "01123456789",
      "Decoração",
      "Em aberto",
      1234.56,
      234.56,
      1000,
    ]);
    expect(report.rows[1]).toEqual([
      "Cancelado",
      "Serviço",
      "Sem fornecedor",
      "",
      "Sem categoria",
      "Cancelado",
      1234.56,
      100,
      0,
    ]);
    expect(report.totals).toMatchObject({
      contracted: 246912,
      paid: 23456,
      balance: 223456,
      refunded: 5000,
      loss: 5000,
    });
  });

  it("gera XLSX legível, com moeda numérica e nomes como texto, sem fórmulas", async () => {
    const blob = await createItemsXlsx(report);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const rows = await readSheet(Buffer.from(bytes));
    expect(rows[6]?.slice(0, 9)).toEqual(report.rows[0]);
    expect(rows[8]?.[0]).toBe("=SUM(1,1)");
    expect(rows.at(-1)?.slice(6)).toEqual([2469.12, 234.56, 2234.56]);
    const files = unzipSync(bytes);
    const xml = strFromU8(files["xl/worksheets/sheet1.xml"]!);
    expect(xml).not.toContain("<f>");
    expect(xml).toContain('autoFilter ref="A6:I9"');
    expect(xml).toContain('ySplit="6"');
    expect(strFromU8(files["xl/styles.xml"]!)).toContain("#,##0.00");
  });

  it("gera PDF paginado com acentos, cabeçalhos repetidos e o último item", async () => {
    const many = buildItemsReport(
      Array.from({ length: 95 }, (_, index) =>
        make(
          `Decoração ${index + 1} · ${"Nome longo para testar a quebra de linhas. ".repeat(3)}`,
        ),
      ),
      [],
      [],
      new URLSearchParams(),
    );
    const task = getDocument({
      data: new Uint8Array(await (await createItemsPdf(many)).arrayBuffer()),
      useSystemFonts: true,
    });
    const pdf = await task.promise;
    try {
      expect(pdf.numPages).toBeGreaterThan(1);
      const pages: string[] = [];
      for (let number = 1; number <= pdf.numPages; number++) {
        const page = await pdf.getPage(number);
        const text = (await page.getTextContent()).items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ");
        expect(text).toContain("Fornecedor");
        expect(text).toContain(`Página ${number} de ${pdf.numPages}`);
        pages.push(text);
      }
      expect(pages[0]).toContain("Serviços e produtos");
      expect(pages.at(-1)).toContain("Decoração 95");
      expect(pages.at(-1)).toContain("Totais ativos");
    } finally {
      await task.destroy();
    }
  });
});
