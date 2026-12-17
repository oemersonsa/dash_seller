import { describe, expect, it } from "vitest";
import { calcularMetaDoMes } from "./metas";

describe("calcularMetaDoMes", () => {
  it("68% no meio do mes projeta a meta proporcional", () => {
    const calculo = calcularMetaDoMes({
      realizado: 680000,
      meta: 1000000,
      mesIso: "2026-12-01",
      hojeIso: "2026-12-17",
    });
    expect(calculo.diasDecorridos).toBe(17);
    expect(calculo.diasNoMes).toBe(31);
    expect(calculo.diasRestantes).toBe(15);
    expect(calculo.percentualBps).toBe(6800);
    expect(calculo.falta).toBe(320000);
    expect(calculo.necessarioPorDia).toBe(21334);
    expect(calculo.projecao).toBe(1240000);
  });

  it("meta zerada nao tem percentual nem falta", () => {
    const calculo = calcularMetaDoMes({
      realizado: 5000,
      meta: 0,
      mesIso: "2026-02-01",
      hojeIso: "2026-02-28",
    });
    expect(calculo.percentualBps).toBeNull();
    expect(calculo.falta).toBe(0);
    expect(calculo.necessarioPorDia).toBe(0);
    expect(calculo.diasNoMes).toBe(28);
    expect(calculo.projecao).toBe(5000);
  });

  it("realizado acima da meta zera a falta", () => {
    const calculo = calcularMetaDoMes({
      realizado: 1200000,
      meta: 1000000,
      mesIso: "2026-12-01",
      hojeIso: "2026-12-17",
    });
    expect(calculo.percentualBps).toBe(12000);
    expect(calculo.falta).toBe(0);
    expect(calculo.necessarioPorDia).toBe(0);
  });

  it("mes futuro tem zero dias decorridos e projecao igual ao realizado", () => {
    const calculo = calcularMetaDoMes({
      realizado: 0,
      meta: 310000,
      mesIso: "2027-01-01",
      hojeIso: "2026-12-17",
    });
    expect(calculo.diasDecorridos).toBe(0);
    expect(calculo.diasRestantes).toBe(31);
    expect(calculo.necessarioPorDia).toBe(10000);
    expect(calculo.projecao).toBe(0);
  });

  it("mes encerrado nao tem dias restantes", () => {
    const calculo = calcularMetaDoMes({
      realizado: 900000,
      meta: 1000000,
      mesIso: "2026-11-01",
      hojeIso: "2026-12-17",
    });
    expect(calculo.diasDecorridos).toBe(30);
    expect(calculo.diasRestantes).toBe(0);
    expect(calculo.necessarioPorDia).toBe(100000);
    expect(calculo.projecao).toBe(900000);
  });
});
