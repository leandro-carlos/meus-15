import {
  dashboard,
  summarizeItem,
  type Category,
  type Item,
  type Supplier,
} from "@meus-15/shared";
import type { Row } from "write-excel-file/browser";
import { colors } from "../theme/colors";
import { money, today } from "./format";

const title = "Serviços e produtos";
const headers = [
  "Item",
  "Tipo",
  "Fornecedor",
  "Telefone",
  "Categoria",
  "Situação",
  "Contratado (R$)",
  "Pago (R$)",
  "Saldo (R$)",
];
const totalsNote =
  "Totais apenas dos itens ativos. Cancelados são exibidos para consulta.";

export function buildItemsReport(
  items: Item[],
  categories: Category[],
  suppliers: Supplier[],
  params: URLSearchParams,
) {
  const categoryId = params.get("categoryId");
  const supplierId = params.get("supplierId");
  const filters =
    [
      params.get("q") ? `Busca: ${params.get("q")}` : "",
      categoryId
        ? `Categoria: ${categories.find((row) => row.id === categoryId)?.name ?? "Sem categoria"}`
        : "",
      supplierId
        ? `Fornecedor: ${suppliers.find((row) => row.id === supplierId)?.name ?? "Sem fornecedor"}`
        : "",
    ]
      .filter(Boolean)
      .join(" · ") || "Todos os itens";
  return {
    filters,
    generatedAt: new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    }).format(new Date()),
    totals: dashboard(items, categories, suppliers, today(), 0).totals,
    rows: items.map((item) => {
      const summary = summarizeItem(item);
      const supplier = suppliers.find((row) => row.id === item.supplierId);
      return [
        item.name,
        item.type === "service" ? "Serviço" : "Produto",
        supplier?.name ?? "Sem fornecedor",
        supplier?.phone ?? "",
        categories.find((row) => row.id === item.categoryId)?.name ??
          "Sem categoria",
        item.status === "cancelled"
          ? "Cancelado"
          : summary.balance === 0
            ? "Quitado"
            : "Em aberto",
        summary.final / 100,
        summary.paid / 100,
        summary.balance / 100,
      ];
    }),
  };
}

type ItemsReport = ReturnType<typeof buildItemsReport>;

export async function createItemsPdf(report: ItemsReport) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", format: "a4" });
  doc.setProperties({ title, author: "Meus 15" });
  doc.setTextColor(colors.light.primary);
  doc.setFontSize(20);
  doc.text(title, 14, 19);
  doc.setTextColor(colors.light.text);
  doc.setFontSize(9);
  doc.text(`Meus 15 · Exportado em ${report.generatedAt} (São Paulo)`, 14, 26);
  const filterLines = doc.splitTextToSize(report.filters, 269) as string[];
  doc.text(filterLines, 14, 33);
  const startY = 39 + filterLines.length * 4;
  doc.text(totalsNote, 14, startY - 2);
  autoTable(doc, {
    startY: startY + 2,
    head: [headers],
    body: report.rows.map((row) =>
      row.map((value, index) =>
        index >= 6 ? money(Number(value) * 100) : String(value),
      ),
    ),
    foot: [
      [
        { content: "Totais ativos", colSpan: 6 },
        money(report.totals.contracted),
        money(report.totals.paid),
        money(report.totals.balance),
      ],
    ],
    showFoot: "lastPage",
    theme: "striped",
    margin: { top: 14, right: 14, bottom: 18, left: 14 },
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 2.5,
      textColor: colors.light.text,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: colors.light.primary,
      textColor: colors.light.onPrimary,
    },
    footStyles: { fillColor: colors.light.rail, textColor: colors.light.text },
    alternateRowStyles: { fillColor: colors.light.background },
    columnStyles: {
      0: { cellWidth: 48 },
      1: { cellWidth: 18 },
      2: { cellWidth: 39 },
      3: { cellWidth: 29 },
      4: { cellWidth: 31 },
      5: { cellWidth: 23 },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { halign: "right" },
    },
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(colors.light.secondary);
    doc.text(`Meus 15 · ${report.rows.length} itens`, 14, 201);
    doc.text(`Página ${page} de ${pages}`, 283, 201, { align: "right" });
  }
  return doc.output("blob");
}

export async function createItemsXlsx(report: ItemsReport) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const merged = (value: string): Row => [
    { value, type: String, columnSpan: 9, wrap: true, height: 32 },
  ];
  const currency = (value: number) => ({
    value,
    type: Number,
    format: '"R$" #,##0.00',
    align: "right" as const,
  });
  const data: Row[] = [
    [
      {
        value: title,
        columnSpan: 9,
        fontSize: 18,
        fontWeight: "bold",
        textColor: colors.light.primary,
        height: 32,
      },
    ],
    merged(`Meus 15 · Exportado em ${report.generatedAt} (São Paulo)`),
    merged(report.filters),
    merged(totalsNote),
    [],
    headers.map((value) => ({
      value,
      type: String,
      fontWeight: "bold",
      backgroundColor: colors.light.primary,
      textColor: colors.light.onPrimary,
      wrap: true,
      height: 32,
    })),
    ...report.rows.map((row) =>
      row.map((value, index) =>
        index >= 6
          ? currency(Number(value))
          : {
              value: String(value),
              type: String,
              wrap: true,
              alignVertical: "top" as const,
            },
      ),
    ),
    [],
    [
      { value: "Totais ativos", columnSpan: 6, fontWeight: "bold" },
      null,
      null,
      null,
      null,
      null,
      currency(report.totals.contracted / 100),
      currency(report.totals.paid / 100),
      currency(report.totals.balance / 100),
    ],
  ];
  return writeExcelFile(
    data,
    {
      sheet: title,
      columns: [40, 14, 32, 23, 26, 18, 22, 22, 22].map((width) => ({ width })),
      stickyRowsCount: 6,
      autoFilter: {
        from: { row: 6, column: 1 },
        to: { row: 6 + report.rows.length, column: 9 },
      },
      orientation: "landscape",
    },
    { fontFamily: "Calibri", fontSize: 11 },
  ).toBlob();
}

export async function downloadItemsReport(
  format: "pdf" | "xlsx",
  report: ItemsReport,
) {
  const blob = await (format === "pdf"
    ? createItemsPdf(report)
    : createItemsXlsx(report));
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `servicos-e-produtos-${today()}.${format}`;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
