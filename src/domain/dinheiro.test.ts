import { describe, expect, it } from "vitest";
import {
  converterPercentualParaBps,
  converterReaisParaCentavos,
  formatarBps,
  formatarCentavos,
} from "./dinheiro";

describe("converterReaisParaCentavos", () => {
  it("converte formato brasileiro", () => {
    expect(converterReaisParaCentavos("12,34")).toBe(1234);
    expect(converterReaisParaCentavos("1.234,56")).toBe(123456);
    expect(converterReaisParaCentavos("12,3")).toBe(1230);
    expect(converterReaisParaCentavos("100")).toBe(10000);
    expect(converterReaisParaCentavos("0,05")).toBe(5);
    expect(converterReaisParaCentavos("R$ 9,99")).toBe(999);
  });

  it("rejeita texto invalido e negativo", () => {
    expect(converterReaisParaCentavos("abc")).toBeNull();
    expect(converterReaisParaCentavos("-1,00")).toBeNull();
    expect(converterReaisParaCentavos("1,234")).toBeNull();
    expect(converterReaisParaCentavos("")).toBeNull();
  });
});

describe("formatarCentavos", () => {
  it("formata centavos de number, bigint e string", () => {
    expect(formatarCentavos(123456)).toContain("1.234,56");
    expect(formatarCentavos(BigInt(123456))).toContain("1.234,56");
    expect(formatarCentavos("123456")).toContain("1.234,56");
    expect(formatarCentavos(5)).toContain("0,05");
  });
});

describe("percentual em bps", () => {
  it("converte ida e volta", () => {
    expect(converterPercentualParaBps("6")).toBe(600);
    expect(converterPercentualParaBps("6,5")).toBe(650);
    expect(converterPercentualParaBps("6.29")).toBe(629);
    expect(converterPercentualParaBps("0,1")).toBe(10);
    expect(formatarBps(600)).toBe("6%");
    expect(formatarBps(650)).toBe("6,5%");
    expect(formatarBps(629)).toBe("6,29%");
  });

  it("rejeita invalido e acima de 100%", () => {
    expect(converterPercentualParaBps("101")).toBeNull();
    expect(converterPercentualParaBps("abc")).toBeNull();
    expect(converterPercentualParaBps("-1")).toBeNull();
  });
});
