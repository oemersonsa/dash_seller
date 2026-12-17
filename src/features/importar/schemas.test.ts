import { describe, expect, it } from "vitest";
import { linhaImportacaoSchema } from "./schemas";

const registroValido = {
  numero: 7,
  pedido: {
    numero_externo: "2000000001",
    data_venda: "2026-11-30T23:33:00-03:00",
    status: "entregue",
    imposto_bps: null,
    qualidade: null,
  },
  itens: [
    {
      chave_item: "CANECA-AZ|MLB123",
      produto_id: null,
      sku_externo: "CANECA-AZ",
      quantidade: 1,
      preco_unit: 10000,
      custo_unit: null,
      embalagem_unit: null,
    },
  ],
  lancamentos: [
    {
      tipo: "venda",
      valor: 10000,
      data: "2026-11-30",
      origem: "mercado_livre_vendas",
      chave_origem: "venda|CANECA-AZ|MLB123",
    },
  ],
};

describe("linhaImportacaoSchema", () => {
  it("aceita registro canonico e linha de erro", () => {
    expect(linhaImportacaoSchema.safeParse(registroValido).success).toBe(
      true,
    );
    expect(
      linhaImportacaoSchema.safeParse({ numero: 3, erro: "Data inválida." })
        .success,
    ).toBe(true);
  });

  it("rejeita tipo de lancamento desconhecido e data sem offset", () => {
    const tipoRuim = structuredClone(registroValido);
    (tipoRuim.lancamentos[0] as { tipo: string }).tipo = "foo";
    expect(linhaImportacaoSchema.safeParse(tipoRuim).success).toBe(false);

    const semOffset = structuredClone(registroValido);
    semOffset.pedido.data_venda = "2026-11-30T23:33:00";
    expect(linhaImportacaoSchema.safeParse(semOffset).success).toBe(false);
  });
});
