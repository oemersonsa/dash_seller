import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  converterDataMercadoLivre,
  mercadoLivreVendas,
} from "./mercado-livre-vendas";

function linhaBase(alteracoes: Record<string, unknown> = {}) {
  return {
    "N.º de venda": "2000000001",
    "Data de venda": "30 de novembro de 2026 23:33 hs.",
    Estado: "Entregue",
    Unidades: 1,
    "Receita por produtos (BRL)": 100,
    "Tarifa de venda e impostos (BRL)": -14,
    "Receita por envio (BRL)": 0,
    "Tarifas de envio (BRL)": -12,
    "Descontos e bônus": 0,
    "Cancelamentos e reembolsos (BRL)": 0,
    SKU: "CANECA-AZ",
    "# de anúncio": "MLB123",
    "Preço unitário de venda do anúncio (BRL)": 100,
    ...alteracoes,
  };
}

describe("mercadoLivreVendas.detectar", () => {
  it("exige as colunas obrigatorias", () => {
    expect(
      mercadoLivreVendas.detectar([
        "N.º de venda",
        "Data de venda",
        "Estado",
        "Tarifa de venda e impostos (BRL)",
        "Preço unitário de venda do anúncio (BRL)",
      ]),
    ).toBe(true);
    expect(
      mercadoLivreVendas.detectar(["N.º de venda", "Data de venda"]),
    ).toBe(false);
  });

  it("localiza o cabecalho abaixo das linhas de titulo", () => {
    const indice = mercadoLivreVendas.localizarCabecalho?.([
      [null],
      ["titulo"],
      ["N.º de venda", "Data de venda"],
    ]);
    expect(indice).toBe(2);
  });
});

describe("mercadoLivreVendas.normalizar", () => {
  it("mapeia uma linha de venda para o canonico", () => {
    const resultado = mercadoLivreVendas.normalizar(linhaBase());
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const [registro] = resultado.dados;
    expect(registro?.pedido.numero_externo).toBe("2000000001");
    expect(registro?.pedido.data_venda).toBe("2026-11-30T23:33:00-03:00");
    expect(registro?.pedido.status).toBe("entregue");
    expect(registro?.pedido.imposto_bps).toBeNull();
    expect(registro?.itens).toEqual([
      {
        chave_item: "CANECA-AZ|MLB123",
        produto_id: null,
        sku_externo: "CANECA-AZ",
        quantidade: 1,
        preco_unit: 10000,
        custo_unit: null,
        embalagem_unit: null,
      },
    ]);
    expect(registro?.lancamentos).toEqual([
      expect.objectContaining({ tipo: "venda", valor: 10000 }),
      expect.objectContaining({ tipo: "comissao", valor: -1400 }),
      expect.objectContaining({ tipo: "frete_vendedor", valor: -1200 }),
    ]);
  });

  it("mapeia cancelada e devolvida", () => {
    const cancelada = mercadoLivreVendas.normalizar(
      linhaBase({ Estado: "Cancelada pelo comprador" }),
    );
    expect(cancelada.ok && cancelada.dados[0]?.pedido.status).toBe(
      "cancelado",
    );

    const devolvida = mercadoLivreVendas.normalizar(
      linhaBase({
        Estado: "Devolução finalizada com reembolso para o comprador",
        "Cancelamentos e reembolsos (BRL)": -100,
      }),
    );
    expect(devolvida.ok && devolvida.dados[0]?.pedido.status).toBe(
      "devolvido",
    );
    expect(
      devolvida.ok &&
        devolvida.dados[0]?.lancamentos.some(
          (l) => l.tipo === "reembolso" && l.valor === -10000,
        ),
    ).toBe(true);
  });

  it("rejeita linha sem numero de venda ou com data invalida", () => {
    const semNumero = mercadoLivreVendas.normalizar(
      linhaBase({ "N.º de venda": "" }),
    );
    expect(semNumero.ok).toBe(false);
    const dataRuim = mercadoLivreVendas.normalizar(
      linhaBase({ "Data de venda": "ontem" }),
    );
    expect(dataRuim.ok).toBe(false);
  });
});

describe("converterDataMercadoLivre", () => {
  it("aceita o formato longo em portugues, curto e Date", () => {
    expect(
      converterDataMercadoLivre("5 de janeiro de 2026 8:05 hs."),
    ).toBe("2026-01-05T08:05:00-03:00");
    expect(converterDataMercadoLivre("05/01/2026 08:05")).toBe(
      "2026-01-05T08:05:00-03:00",
    );
    expect(
      converterDataMercadoLivre(new Date(Date.UTC(2026, 0, 5, 11, 5))),
    ).toBe("2026-01-05T11:05:00.000Z");
  });

  it("rejeita data inexistente", () => {
    expect(converterDataMercadoLivre("31 de fevereiro de 2026")).toBeNull();
    expect(converterDataMercadoLivre("32/01/2026")).toBeNull();
  });
});

describe("fixture real do Mercado Livre", () => {
  it("normaliza as linhas de dados sem expor dados pessoais", () => {
    const caminho = resolve(
      "tests/fixtures",
      "20261217_Vendas_BR_Mercado_Libre_y_Mercado_Shops_2026-12-17_11-05hs_3429428442.xlsx",
    );
    const workbook = XLSX.read(readFileSync(caminho), {
      type: "buffer",
      cellDates: true,
    });
    const linhasBrutas = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets["Vendas BR"],
      { header: 1, defval: null },
    );
    const indice = mercadoLivreVendas.localizarCabecalho?.(linhasBrutas);
    expect(indice).toBe(5);

    const cabecalhos = (linhasBrutas[indice ?? 0] ?? []).map((c) =>
      String(c ?? "").trim(),
    );
    expect(mercadoLivreVendas.detectar(cabecalhos)).toBe(true);

    let canonicos = 0;
    let erros = 0;
    for (let i = (indice ?? 0) + 1; i < linhasBrutas.length; i++) {
      const bruta = linhasBrutas[i] ?? [];
      if (bruta.every((c) => c === null || c === "")) continue;
      const registro: Record<string, unknown> = {};
      cabecalhos.forEach((cabecalho, coluna) => {
        if (cabecalho !== "" && !(cabecalho in registro)) {
          registro[cabecalho] = bruta[coluna] ?? null;
        }
      });
      const resultado = mercadoLivreVendas.normalizar(registro);
      if (resultado.ok) {
        canonicos += resultado.dados.length;
        const serializado = JSON.stringify(resultado.dados);
        expect(serializado).not.toContain("Comprador");
        expect(serializado).not.toContain("CPF");
        expect(serializado).not.toContain("Endereço");
      } else {
        erros += 1;
      }
    }
    expect(canonicos).toBeGreaterThanOrEqual(40);
    expect(erros).toBeLessThanOrEqual(5);
  });
});
