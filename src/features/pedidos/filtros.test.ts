import { describe, expect, it } from "vitest";
import { lerFiltros, montarUrlPedidos } from "./filtros";

describe("filtros de pedidos", () => {
  it("le os parametros da URL", () => {
    const filtros = lerFiltros({
      q: "EX1",
      loja: "abc",
      status: "entregue",
      de: "2026-12-01",
      ate: "2026-12-31",
      pagina: "3",
    });
    expect(filtros).toEqual({
      busca: "EX1",
      lojaId: "abc",
      status: "entregue",
      de: "2026-12-01",
      ate: "2026-12-31",
      pagina: 3,
    });
  });

  it("usa padroes para pagina invalida ou ausente", () => {
    expect(lerFiltros({}).pagina).toBe(1);
    expect(lerFiltros({ pagina: "0" }).pagina).toBe(1);
    expect(lerFiltros({ pagina: ["2"] }).pagina).toBe(2);
  });

  it("monta URL omitindo vazios e a primeira pagina", () => {
    const filtros = lerFiltros({ q: "EX1", pagina: "9" });
    expect(montarUrlPedidos(filtros, 1)).toBe("/pedidos?q=EX1");
    expect(montarUrlPedidos(filtros, 2)).toBe("/pedidos?q=EX1&pagina=2");
    expect(
      montarUrlPedidos(
        { busca: "", lojaId: "", status: "", de: "", ate: "", pagina: 1 },
        1,
      ),
    ).toBe("/pedidos");
  });
});
