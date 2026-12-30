export const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );
export const dateLabel = (date: string | null) =>
  date
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(`${date}T12:00:00Z`))
    : "Sem vencimento";
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const METHOD_LABELS: Record<string, string> = {
  pix: "Pix",
  cash: "Dinheiro",
  credit: "Cartão de crédito",
  debit: "Cartão de débito",
  boleto: "Boleto bancário",
  transfer: "Transferência bancária",
  other: "Outros",
};
export const STATUS_LABELS = {
  paid: "Quitada",
  undated: "Sem vencimento",
  overdue: "Atrasada",
  today: "Vence hoje",
  soon: "Próxima do vencimento",
  open: "Em aberto",
  cancelled: "Cancelada",
};
export function parseMoney(text: string): number {
  const value = text
    .trim()
    .replace(/R\$\s?/g, "")
    .replace(/\s/g, "");
  if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(value))
    throw new Error("Informe o valor em reais, como 1.200,00.");
  const [integer, decimal = ""] = value.replaceAll(".", "").split(",");
  const result = Number(integer) * 100 + Number(decimal.padEnd(2, "0"));
  if (!Number.isSafeInteger(result))
    throw new Error("O valor informado é muito alto.");
  return result;
}
export const moneyInput = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  });
export function fileError(file: File): string | null {
  const ext = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  const limit = ["jpg", "jpeg", "png", "webp"].includes(ext)
    ? 10
    : ["heic", "heif"].includes(ext)
      ? 15
      : ext === "pdf"
        ? 20
        : 0;
  if (!limit) return "Use JPG, PNG, WebP, HEIC/HEIF ou PDF.";
  return file.size > limit * 1024 * 1024
    ? `${file.name}: o limite deste formato é ${limit} MB.`
    : null;
}
export function maskTaxId(value: string) {
  const clean = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 14);
  if (clean.length <= 11 && !/[A-Z]/.test(clean))
    return clean
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3}\.\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3}\.\d{3}\.\d{3})(\d)/, "$1-$2");
  return clean
    .replace(/^(.{2})(.)/, "$1.$2")
    .replace(/^(.{2}\..{3})(.)/, "$1.$2")
    .replace(/^(.{2}\..{3}\..{3})(.)/, "$1/$2")
    .replace(/(.{4})(\d{1,2})$/, "$1-$2");
}
export function maskPhone(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 15);
  if (digits.length > 11) return `+${digits}`;
  return digits
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{4,5})(\d{4})$/, "$1-$2");
}
