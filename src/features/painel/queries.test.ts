import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({
  criarClienteServidor: async () => ({
    rpc: (nome: string, params: unknown) => mocks.rpc(nome, params),
  }),
}));

import { buscarResumoPeriodo, buscarSeriePeriodo } from "./queries";

const resumo = {
  faturamento_bruto: 35000,
  faturamento_liquido: 15000,
  margem: 3700,
  margem_pct_bps: 1057,
  pedidos: 3,
  unidades: 3,
  ticket_medio: 5000,
  cancelamentos: 1,
  devolucoes: 1,
  pedidos_prejuizo: 1,
  por_plataforma: [
    {
      plataforma_id: "a1111111-1111-4111-8111-111111111111",
      plataforma_nome: "Mercado Livre",
      faturamento_liquido: 10000,
      margem: 100,
      pedidos: 2,
      dados_ate: "2026-12-03",
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("buscarResumoPeriodo", () => {
  it("valida e devolve o resumo do RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: resumo, error: null });
    const resultado = await buscarResumoPeriodo({
      inicio: "2026-12-01T00:00:00-03:00",
      fimExclusivo: "2026-12-18T00:00:00-03:00",
      lojas: null,
    });
    expect(resultado.faturamento_liquido).toBe(15000);
    expect(resultado.por_plataforma[0]?.plataforma_nome).toBe(
      "Mercado Livre",
    );
  });

  it("erro do RPC vira resumo vazio", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "boom" },
    });
    const resultado = await buscarResumoPeriodo({
      inicio: "2026-12-01T00:00:00-03:00",
      fimExclusivo: "2026-12-18T00:00:00-03:00",
      lojas: null,
    });
    expect(resultado.pedidos).toBe(0);
    expect(resultado.faturamento_liquido).toBe(0);
  });
});

describe("buscarSeriePeriodo", () => {
  it("valida os pontos da serie", async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        {
          rotulo: "2026-12-01",
          atual_liquido: 10000,
          atual_margem: 2700,
          anterior_liquido: 0,
          anterior_margem: 0,
        },
      ],
      error: null,
    });
    const serie = await buscarSeriePeriodo({
      inicio: "2026-12-01T00:00:00-03:00",
      fimExclusivo: "2026-12-18T00:00:00-03:00",
      granularidade: "dia",
      lojas: null,
    });
    expect(serie).toHaveLength(1);
    expect(serie[0]?.atual_margem).toBe(2700);
  });
});
