import { describe, expect, it } from "vitest";
import {
  diferencaDiasIso,
  formatarVariacaoBps,
  formatarVariacaoPontosPercentuais,
  ehDataIsoValida,
  hojeEmSaoPaulo,
  montarComparacao,
  periodoAnterior,
  periodoPersonalizado,
  resolverPeriodo,
  somarAnosComClamp,
  somarDiasIso,
  variacaoBps,
} from "./periodos";

describe("hojeEmSaoPaulo", () => {
  it("usa o fuso do negocio na virada do dia", () => {
    // 01:30 UTC ainda e o dia anterior em Sao Paulo (UTC-3).
    expect(hojeEmSaoPaulo(new Date("2026-12-17T01:30:00Z"))).toBe(
      "2026-12-16",
    );
    expect(hojeEmSaoPaulo(new Date("2026-12-17T03:30:00Z"))).toBe(
      "2026-12-17",
    );
  });
});

describe("aritmetica de datas", () => {
  it("soma dias cruzando mes e ano", () => {
    expect(somarDiasIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(somarDiasIso("2026-01-01", -1)).toBe("2025-12-31");
    expect(somarDiasIso("2026-02-28", 1)).toBe("2026-03-01");
    expect(somarDiasIso("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("diferenca em dias entre datas", () => {
    expect(diferencaDiasIso("2026-12-01", "2026-12-17")).toBe(16);
    expect(diferencaDiasIso("2026-12-31", "2027-01-01")).toBe(1);
  });

  it("soma anos com clamp para 29 de fevereiro", () => {
    expect(somarAnosComClamp("2028-02-29", -1)).toBe("2027-02-28");
    expect(somarAnosComClamp("2026-12-17", -1)).toBe("2025-12-17");
  });

  it("valida datas inexistentes", () => {
    expect(ehDataIsoValida("2026-02-30")).toBe(false);
    expect(ehDataIsoValida("2026-13-01")).toBe(false);
    expect(ehDataIsoValida("17/12/2026")).toBe(false);
    expect(ehDataIsoValida("2026-12-17")).toBe(true);
  });
});

describe("resolverPeriodo", () => {
  it("dia e o proprio dia", () => {
    expect(resolverPeriodo("dia", "2026-12-17")).toEqual({
      inicio: "2026-12-17",
      fim: "2026-12-17",
    });
  });

  it("semana comeca na segunda e atravessa o ano", () => {
    // 2026-01-01 e quinta-feira.
    expect(resolverPeriodo("semana", "2026-01-01")).toEqual({
      inicio: "2025-12-29",
      fim: "2026-01-04",
    });
    // Domingo pertence a semana que comecou na segunda anterior.
    expect(resolverPeriodo("semana", "2026-01-04")).toEqual({
      inicio: "2025-12-29",
      fim: "2026-01-04",
    });
    // Segunda abre uma nova semana.
    expect(resolverPeriodo("semana", "2026-01-05")).toEqual({
      inicio: "2026-01-05",
      fim: "2026-01-11",
    });
  });

  it("mes respeita 28, 29, 30 e 31 dias", () => {
    expect(resolverPeriodo("mes", "2026-02-10").fim).toBe("2026-02-28");
    expect(resolverPeriodo("mes", "2028-02-10").fim).toBe("2028-02-29");
    expect(resolverPeriodo("mes", "2026-04-10").fim).toBe("2026-04-30");
    expect(resolverPeriodo("mes", "2026-12-10")).toEqual({
      inicio: "2026-12-01",
      fim: "2026-12-31",
    });
  });

  it("ano vai de janeiro a dezembro", () => {
    expect(resolverPeriodo("ano", "2026-06-15")).toEqual({
      inicio: "2026-01-01",
      fim: "2026-12-31",
    });
  });

  it("referencia invalida lanca erro", () => {
    expect(() => resolverPeriodo("mes", "2026-02-30")).toThrow();
    expect(() => resolverPeriodo("dia", "ontem")).toThrow();
  });
});

describe("periodoPersonalizado", () => {
  it("aceita inicio ate o fim e rejeita invertido", () => {
    expect(periodoPersonalizado("2026-12-01", "2026-12-17")).toEqual({
      inicio: "2026-12-01",
      fim: "2026-12-17",
    });
    expect(() => periodoPersonalizado("2026-12-17", "2026-12-01")).toThrow();
  });
});

describe("montarComparacao em andamento", () => {
  it("mes atual compara dias equivalentes do mes anterior", () => {
    const comparacao = montarComparacao("mes", "2026-12-17");
    expect(comparacao.atual).toEqual({
      inicio: "2026-12-01",
      fim: "2026-12-17",
    });
    expect(comparacao.anterior).toEqual({
      inicio: "2026-11-01",
      fim: "2026-11-17",
    });
    expect(comparacao.anoAnterior).toEqual({
      inicio: "2025-12-01",
      fim: "2025-12-17",
    });
  });

  it("limita ao fim do mes menor (fevereiro de 28 dias)", () => {
    const comparacao = montarComparacao("mes", "2026-03-31");
    expect(comparacao.atual).toEqual({
      inicio: "2026-03-01",
      fim: "2026-03-31",
    });
    expect(comparacao.anterior).toEqual({
      inicio: "2026-02-01",
      fim: "2026-02-28",
    });
  });

  it("fevereiro completo compara o mes anterior completo", () => {
    const comparacao = montarComparacao("mes", "2026-02-28");
    expect(comparacao.atual).toEqual({
      inicio: "2026-02-01",
      fim: "2026-02-28",
    });
    expect(comparacao.anterior).toEqual({
      inicio: "2026-01-01",
      fim: "2026-01-31",
    });
  });

  it("fevereiro em andamento compara dias equivalentes de janeiro", () => {
    const comparacao = montarComparacao("mes", "2026-02-27");
    expect(comparacao.atual).toEqual({
      inicio: "2026-02-01",
      fim: "2026-02-27",
    });
    expect(comparacao.anterior).toEqual({
      inicio: "2026-01-01",
      fim: "2026-01-27",
    });
  });

  it("virada de ano na semana corrente", () => {
    const comparacao = montarComparacao("semana", "2026-01-01");
    expect(comparacao.atual).toEqual({
      inicio: "2025-12-29",
      fim: "2026-01-01",
    });
    expect(comparacao.anterior).toEqual({
      inicio: "2025-12-22",
      fim: "2025-12-25",
    });
    expect(comparacao.anoAnterior).toEqual({
      inicio: "2024-12-29",
      fim: "2025-01-01",
    });
  });

  it("virada de ano no dia 1 de janeiro (granularidade ano)", () => {
    const comparacao = montarComparacao("ano", "2026-01-01");
    expect(comparacao.atual).toEqual({
      inicio: "2026-01-01",
      fim: "2026-01-01",
    });
    expect(comparacao.anterior).toEqual({
      inicio: "2025-01-01",
      fim: "2025-01-01",
    });
  });

  it("dia atual compara com ontem", () => {
    const comparacao = montarComparacao("dia", "2026-01-01");
    expect(comparacao.anterior).toEqual({
      inicio: "2025-12-31",
      fim: "2025-12-31",
    });
    expect(comparacao.anoAnterior).toEqual({
      inicio: "2025-01-01",
      fim: "2025-01-01",
    });
  });
});

describe("periodoAnterior encerrado e personalizado", () => {
  it("periodo encerrado compara com o bloco completo anterior", () => {
    const novembro = resolverPeriodo("mes", "2026-11-05");
    expect(periodoAnterior(novembro, "mes", "2026-12-17")).toEqual({
      inicio: "2026-10-01",
      fim: "2026-10-31",
    });
  });

  it("personalizado encerrado volta a mesma duracao", () => {
    const atual = periodoPersonalizado("2026-12-10", "2026-12-17");
    expect(periodoAnterior(atual, "personalizado", "2026-12-20")).toEqual({
      inicio: "2026-12-02",
      fim: "2026-12-09",
    });
  });

  it("personalizado em andamento trunca ate hoje", () => {
    const comparacao = montarComparacao(
      "personalizado",
      "2026-12-15",
      periodoPersonalizado("2026-12-10", "2026-12-17"),
    );
    expect(comparacao.atual).toEqual({
      inicio: "2026-12-10",
      fim: "2026-12-15",
    });
    expect(comparacao.anterior).toEqual({
      inicio: "2026-12-04",
      fim: "2026-12-09",
    });
  });
});

describe("variacao entre periodos", () => {
  it("calcula variacao em bps e trata base zero como sem base", () => {
    expect(variacaoBps(1100, 1000)).toBe(1000);
    expect(variacaoBps(900, 1000)).toBe(-1000);
    expect(variacaoBps(100, 0)).toBeNull();
    expect(variacaoBps(0, 0)).toBeNull();
    expect(formatarVariacaoBps(1000)).toContain("10%");
    expect(formatarVariacaoBps(-1000)).toContain("▼");
    expect(formatarVariacaoBps(null)).toBe("sem base");
  });

  it("margem percentual varia em pontos percentuais", () => {
    expect(formatarVariacaoPontosPercentuais(2700, 2000)).toContain("7");
    expect(formatarVariacaoPontosPercentuais(2700, 2000)).toContain("p.p.");
    expect(formatarVariacaoPontosPercentuais(null, 2000)).toBe("sem base");
    expect(formatarVariacaoPontosPercentuais(2000, 2700)).toContain("▼");
  });
});
