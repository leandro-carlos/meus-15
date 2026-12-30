import { describe, expect, it } from "vitest";
import {
  fileError,
  maskPhone,
  maskTaxId,
  moneyInput,
  parseMoney,
} from "./format";

describe("entradas brasileiras", () => {
  it("converte reais para centavos sem perder a vírgula e recusa valores ambíguos", () => {
    expect(parseMoney("1.200,01")).toBe(120001);
    expect(parseMoney("R$ 12,30")).toBe(1230);
    expect(parseMoney("0,01")).toBe(1);
    expect(moneyInput(120001)).toBe("1200,01");
    for (const value of ["-1", "12.30", "1,234", "", "1e3"])
      expect(() => parseMoney(value)).toThrow();
  });
  it("mantém CPF, CNPJ numérico e CNPJ alfanumérico nas máscaras", () => {
    expect(maskTaxId("52998224725")).toBe("529.982.247-25");
    expect(maskTaxId("04252011000110")).toBe("04.252.011/0001-10");
    expect(maskTaxId("12abc34501de35")).toBe("12.ABC.345/01DE-35");
    expect(maskPhone("11999999999")).toBe("(11) 99999-9999");
  });
  it("recusa arquivos excedentes e formatos não permitidos antes do envio", () => {
    expect(
      fileError({ name: "foto.heif", size: 14 * 1024 * 1024 } as File),
    ).toBeNull();
    expect(
      fileError({ name: "contrato.pdf", size: 21 * 1024 * 1024 } as File),
    ).toContain("20 MB");
    expect(fileError({ name: "arquivo.exe", size: 10 } as File)).toContain(
      "Use JPG",
    );
  });
});
