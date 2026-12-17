import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { lojaIntegradaVendas } from "./loja-integrada-vendas";
import { sheinVendas } from "./shein-vendas";
import { shopeeVendas } from "./shopee-vendas";
import { tiktokVendas } from "./tiktok-vendas";
import type { Importador } from "./tipos";

describe("shopeeVendas", () => {
  it("mapeia pedido concluido com taxas como magnitudes", () => {
    const resultado = shopeeVendas.normalizar({
      "ID do pedido": "123456789012345",
      "Data de criação do pedido": "2026-11-01 09:03",
      "Status do pedido": "Concluído",
      "Status da Devolução / Reembolso": "",
      "Número de referência SKU": "CANECA-AZ",
      Quantidade: 1,
      "Preço acordado": "279.90",
      "Subtotal do produto": "279.90",
      "Desconto do vendedor": "20.99",
      "Taxa de envio pagas pelo comprador": "15.69",
      "Total de frete pago pela loja": "15.69",
      "Taxa de transação": "0.00",
      "Taxa de comissão líquida": "34.56",
      "Returned quantity": 0,
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const registro = resultado.dados[0];
    expect(registro?.pedido).toMatchObject({
      numero_externo: "123456789012345",
      data_venda: "2026-11-01T09:03:00-03:00",
      status: "entregue",
    });
    expect(registro?.itens[0]?.preco_unit).toBe(27990);
    expect(registro?.lancamentos).toEqual([
      expect.objectContaining({ tipo: "venda", valor: 27990 }),
      expect.objectContaining({ tipo: "desconto_vendedor", valor: -2099 }),
      expect.objectContaining({ tipo: "frete_comprador", valor: 1569 }),
      expect.objectContaining({ tipo: "frete_vendedor", valor: -1569 }),
      expect.objectContaining({ tipo: "comissao", valor: -3456 }),
    ]);
  });
});

describe("tiktokVendas", () => {
  it("mapeia M/D/YYYY com AM/PM e frete residual zerado", () => {
    const resultado = tiktokVendas.normalizar({
      "Order ID": "820123456789",
      "Created Time": "11/28/2026 2:09:26 PM",
      "Order Status": "Concluído",
      "Cancelation/Return Type": "",
      "Seller SKU": "CANECA-AZ",
      Quantity: 2,
      "SKU Unit Original Price": "BRL 100,00",
      "SKU Subtotal After Discount": "BRL 190,00",
      "Shipping Fee After Discount": "BRL 0,00",
      "Original Shipping Fee": "BRL 14,10",
      "Shipping Fee Seller Discount": "BRL 0,00",
      "Shipping Fee Platform Discount": "BRL 14,10",
      "Order Refund Amount": "BRL 0,00",
      "Sku Quantity of return": 0,
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const registro = resultado.dados[0];
    expect(registro?.pedido.data_venda).toBe("2026-11-28T14:09:26-03:00");
    expect(registro?.pedido.status).toBe("entregue");
    expect(registro?.lancamentos).toEqual([
      expect.objectContaining({ tipo: "venda", valor: 19000 }),
    ]);
  });
});

describe("sheinVendas", () => {
  it("mapeia magnitudes positivas de comissao e descontos", () => {
    const resultado = sheinVendas.normalizar({
      "Número do pedido": "BR123",
      "Data e hora de criação do pedido": "30 novembro 2026 21:45",
      "Status do pedido": "Entregue",
      "SKU do vendedor": "CANECA-AZ",
      "Número de artigos vendidos": 1,
      "Preço do produto": 419.99,
      Comissão: 75.6,
      "Desconto de campanha da loja": 41.99,
      "Valor do cupom": 11.34,
      "Taxa de intermediação de frete": 6,
      "Taxa de operação de estocagem": 0,
      "Receita estimada de mercadorias": 296.4,
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const registro = resultado.dados[0];
    expect(registro?.pedido.data_venda).toBe("2026-11-30T21:45:00-03:00");
    expect(registro?.lancamentos).toEqual([
      expect.objectContaining({ tipo: "venda", valor: 41999 }),
      expect.objectContaining({ tipo: "comissao", valor: -7560 }),
      expect.objectContaining({ tipo: "desconto_vendedor", valor: -4199 }),
      expect.objectContaining({ tipo: "desconto_vendedor", valor: -1134 }),
      expect.objectContaining({ tipo: "frete_vendedor", valor: -600 }),
    ]);
  });
});

describe("lojaIntegradaVendas", () => {
  it("mapeia arquivado como entregue e taxas positivas como custo", () => {
    const resultado = lojaIntegradaVendas.normalizar({
      "Número do Pedido": "1001",
      Data: "19/11/2026 16:44",
      "Status do Pedido": "Arquivado",
      "Status do Pagamento": "Confirmado",
      Subtotal: 399.9,
      Desconto: 0,
      "Valor do Frete": 25.5,
      "Valor do Produto": 399.9,
      "Quantidade Comprada": 1,
      SKU: "CANECA-AZ",
      Taxas: 12.34,
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const registro = resultado.dados[0];
    expect(registro?.pedido.status).toBe("entregue");
    expect(registro?.pedido.data_venda).toBe("2026-11-19T16:44:00-03:00");
    expect(registro?.lancamentos).toEqual([
      expect.objectContaining({ tipo: "venda", valor: 39990 }),
      expect.objectContaining({ tipo: "frete_comprador", valor: 2550 }),
      expect.objectContaining({ tipo: "taxa_fixa", valor: -1234 }),
    ]);
  });
});

function normalizarFixture(
  adaptador: Importador,
  arquivo: string,
  aba: string,
): { canonicos: number; erros: number } {
  const workbook = XLSX.read(readFileSync(resolve("tests/fixtures", arquivo)), {
    type: "buffer",
    cellDates: true,
  });
  const linhasBrutas = XLSX.utils.sheet_to_json<unknown[]>(
    workbook.Sheets[aba],
    { header: 1, defval: null },
  );
  const indice = adaptador.localizarCabecalho
    ? adaptador.localizarCabecalho(linhasBrutas)
    : 0;
  expect(indice).toBeGreaterThanOrEqual(0);
  const cabecalhos = (linhasBrutas[indice] ?? []).map((c) =>
    String(c ?? "").trim(),
  );
  expect(adaptador.detectar(cabecalhos)).toBe(true);

  let canonicos = 0;
  let erros = 0;
  const inicio = indice + 1 + (adaptador.linhasParaPularAposCabecalho ?? 0);
  for (let i = inicio; i < linhasBrutas.length; i++) {
    const bruta = linhasBrutas[i] ?? [];
    if (bruta.every((c) => c === null || c === "")) continue;
    const registro: Record<string, unknown> = {};
    cabecalhos.forEach((cabecalho, coluna) => {
      if (cabecalho !== "" && !(cabecalho in registro)) {
        registro[cabecalho] = bruta[coluna] ?? null;
      }
    });
    const resultado = adaptador.normalizar(registro);
    if (resultado.ok) {
      canonicos += resultado.dados.length;
      const serializado = JSON.stringify(resultado.dados);
      expect(serializado).not.toContain("Comprador");
      expect(serializado).not.toContain("CPF");
      expect(serializado).not.toContain("Buyer");
      expect(serializado).not.toContain("Recipient");
    } else {
      erros += 1;
    }
  }
  return { canonicos, erros };
}

describe("fixtures reais", () => {
  it("Shopee Order.all normaliza as linhas", () => {
    const r = normalizarFixture(
      shopeeVendas,
      "Order.all.20261101_20261130.xlsx",
      "orders",
    );
    expect(r.canonicos).toBeGreaterThanOrEqual(200);
    expect(r.erros).toBeLessThanOrEqual(17);
  });

  it("TikTok OrderSKUList normaliza as linhas de dados", () => {
    const r = normalizarFixture(
      tiktokVendas,
      "Todos pedido-2026-12-17-12_06.xlsx",
      "OrderSKUList",
    );
    expect(r.canonicos).toBeGreaterThanOrEqual(5);
    expect(r.erros).toBeLessThanOrEqual(3);
  });

  it("SHEIN Exportar pedidos normaliza as linhas", () => {
    const r = normalizarFixture(
      sheinVendas,
      "Exportar+pedidos-05+dezembro+2026+09_44-1814406888.xlsx",
      "0",
    );
    expect(r.canonicos).toBeGreaterThanOrEqual(80);
    expect(r.erros).toBeLessThanOrEqual(4);
  });

  it("Loja Integrada normaliza as linhas", () => {
    const r = normalizarFixture(
      lojaIntegradaVendas,
      "Vendas-83549ea7-bdfa-4541-9fe5-8cfdae0f4634.csv",
      "Sheet1",
    );
    expect(r.canonicos).toBeGreaterThanOrEqual(5);
    expect(r.erros).toBeLessThanOrEqual(1);
  });
});
