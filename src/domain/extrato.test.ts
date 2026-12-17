import { describe, expect, it } from "vitest";
import { formatarComSinal } from "./dinheiro";
import { montarExtrato } from "./extrato";

const lancamentos = [
  { tipo: "venda", valor: 10000 },
  { tipo: "comissao", valor: -1400 },
  { tipo: "taxa_fixa", valor: -400 },
  { tipo: "frete_vendedor", valor: -1200 },
];

describe("montarExtrato", () => {
  it("fecha com a margem da view no exemplo de venda normal", () => {
    const extrato = montarExtrato({
      lancamentos,
      itens: [{ quantidade: 1, custo_unit: 3500, embalagem_unit: 200 }],
      impostoValor: 600,
      margemView: 2700,
    });
    expect(extrato.totalLancamentos).toBe(7000);
    expect(extrato.custoTotal).toBe(3500);
    expect(extrato.embalagemTotal).toBe(200);
    expect(extrato.margemCalculada).toBe(2700);
    expect(extrato.confere).toBe(true);
  });

  it("detecta divergencia contra a margem da view", () => {
    const extrato = montarExtrato({
      lancamentos,
      itens: [{ quantidade: 2, custo_unit: 3500, embalagem_unit: 200 }],
      impostoValor: 600,
      margemView: 2700,
    });
    expect(extrato.margemCalculada).toBe(-1000);
    expect(extrato.confere).toBe(false);
  });

  it("sem margem (operador) nao monta custo nem confere", () => {
    const extrato = montarExtrato({
      lancamentos,
      itens: [{ quantidade: 1, custo_unit: null, embalagem_unit: null }],
      impostoValor: null,
      margemView: null,
    });
    expect(extrato.custoTotal).toBeNull();
    expect(extrato.margemCalculada).toBeNull();
    expect(extrato.confere).toBeNull();
    expect(extrato.itensSemCusto).toBe(1);
  });

  it("conta item sem custo como provisorio", () => {
    const extrato = montarExtrato({
      lancamentos: [],
      itens: [{ quantidade: 1, custo_unit: null, embalagem_unit: null }],
      impostoValor: 600,
      margemView: -600,
    });
    expect(extrato.itensSemCusto).toBe(1);
    expect(extrato.margemCalculada).toBe(-600);
    expect(extrato.confere).toBe(true);
  });
});

describe("formatarComSinal", () => {
  it("sinaliza positivo e negativo e zera sem sinal", () => {
    expect(formatarComSinal(10000)).toContain("+");
    expect(formatarComSinal(10000)).toContain("100,00");
    expect(formatarComSinal(-1400)).toContain("−");
    expect(formatarComSinal(-1400)).toContain("14,00");
    expect(formatarComSinal(0)).not.toContain("+");
    expect(formatarComSinal(0)).not.toContain("−");
  });
});
