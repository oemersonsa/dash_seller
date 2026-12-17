import type { StatusPedido } from "@/domain/status";
import {
  converterDataGenerica,
  paraCentavosGenerico,
  paraInteiroGenerico,
  paraMagnitudeCentavos,
  textoCelula,
} from "./conversoes";
import type {
  Importador,
  LancamentoCanonico,
  RegistroCanonico,
  Resultado,
} from "./tipos";

// Exportacao de pedidos do TikTok Shop (aba OrderSKUList), com a
// linha seguinte ao cabecalho trazendo a definicao de cada coluna.
// Datas vem em M/D/YYYY A/PM; valores como "BRL 367,49".
const COLUNAS_OBRIGATORIAS = [
  "Order ID",
  "Seller SKU",
  "Created Time",
  "SKU Subtotal After Discount",
];

const ORIGEM = "tiktok_vendas";

function semAcento(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export const tiktokVendas: Importador = {
  plataforma: "tiktok",
  relatorio: "vendas",
  versao: 1,
  linhasParaPularAposCabecalho: 1,

  detectar(cabecalhos) {
    return COLUNAS_OBRIGATORIAS.every((coluna) =>
      cabecalhos.includes(coluna),
    );
  },

  localizarCabecalho(linhas) {
    return linhas.findIndex((linha) =>
      linha.some((celula) => String(celula ?? "").trim() === "Order ID"),
    );
  },

  normalizar(linha): Resultado<RegistroCanonico[]> {
    const numeroPedido = textoCelula(linha["Order ID"]);
    if (numeroPedido === "") {
      return { ok: false, erro: "Linha sem Order ID." };
    }

    const dataVenda = converterDataGenerica(linha["Created Time"], "MDY");
    if (!dataVenda) {
      return { ok: false, erro: "Created Time inválida." };
    }

    const quantidade = paraInteiroGenerico(linha["Quantity"]);
    if (quantidade === null || quantidade <= 0) {
      return { ok: false, erro: "Quantity inválida." };
    }

    const subtotalDepoisDesconto = paraCentavosGenerico(
      linha["SKU Subtotal After Discount"],
    );
    let precoUnit = paraCentavosGenerico(
      linha["SKU Unit Original Price"],
    );
    if (precoUnit === null && subtotalDepoisDesconto !== null) {
      precoUnit = Math.round(subtotalDepoisDesconto / quantidade);
    }
    if (precoUnit === null || precoUnit < 0) {
      return { ok: false, erro: "Preço unitário inválido." };
    }

    const sku =
      textoCelula(linha["Seller SKU"]) || textoCelula(linha["SKU ID"]);
    if (sku === "") {
      return { ok: false, erro: "Linha sem Seller SKU." };
    }
    const chaveItem = sku;

    const diaDaVenda = dataVenda.slice(0, 10);
    const lancamentos: LancamentoCanonico[] = [];
    const adicionarValor = (
      coluna: string,
      centavos: number | null,
      tipo: LancamentoCanonico["tipo"],
    ) => {
      if (centavos === null || centavos === 0) return;
      lancamentos.push({
        tipo,
        valor: centavos,
        data: diaDaVenda,
        origem: ORIGEM,
        chave_origem: `${coluna}|${chaveItem}`,
      });
    };

    const vendaValor = subtotalDepoisDesconto ?? precoUnit * quantidade;
    if (vendaValor < 0) {
      return { ok: false, erro: "Subtotal negativo." };
    }
    lancamentos.push({
      tipo: "venda",
      valor: vendaValor,
      data: diaDaVenda,
      origem: ORIGEM,
      chave_origem: `venda|${chaveItem}`,
    });

    adicionarValor(
      "frete-comprador",
      paraMagnitudeCentavos(linha["Shipping Fee After Discount"]),
      "frete_comprador",
    );

    // Frete que ficou com o vendedor: original menos o que comprador,
    // vendedor e plataforma abateram.
    const freteOriginal =
      paraMagnitudeCentavos(linha["Original Shipping Fee"]) ?? 0;
    const freteDepois =
      paraMagnitudeCentavos(linha["Shipping Fee After Discount"]) ?? 0;
    const freteDescontoVendedor =
      paraMagnitudeCentavos(linha["Shipping Fee Seller Discount"]) ?? 0;
    const freteDescontoPlataforma =
      paraMagnitudeCentavos(linha["Shipping Fee Platform Discount"]) ?? 0;
    const freteVendedor =
      freteOriginal -
      freteDepois -
      freteDescontoVendedor -
      freteDescontoPlataforma;
    if (freteVendedor > 0) {
      adicionarValor("frete-vendedor", -freteVendedor, "frete_vendedor");
    }

    const reembolso = paraMagnitudeCentavos(
      linha["Order Refund Amount"],
    );
    if (reembolso !== null && reembolso > 0) {
      adicionarValor("reembolso", -reembolso, "reembolso");
    }

    const statusTexto = semAcento(
      textoCelula(linha["Order Status"]).toLowerCase(),
    );
    const tipoCancelamento = semAcento(
      textoCelula(linha["Cancelation/Return Type"]).toLowerCase(),
    );
    const devolvida =
      paraInteiroGenerico(linha["Sku Quantity of return"]) ?? 0;

    let status: StatusPedido;
    if (
      statusTexto.includes("cancel") ||
      tipoCancelamento.includes("cancel")
    ) {
      status = "cancelado";
    } else if (
      devolvida > 0 &&
      (tipoCancelamento.includes("return") ||
        statusTexto.includes("return") ||
        statusTexto.includes("refund") ||
        statusTexto.includes("devolu"))
    ) {
      status =
        devolvida >= quantidade ? "devolvido" : "devolvido_parcial";
    } else if (
      statusTexto.includes("complet") ||
      statusTexto.includes("deliver") ||
      statusTexto.includes("entregue") ||
      statusTexto.includes("conclu")
    ) {
      status = "entregue";
    } else if (
      statusTexto.includes("in transit") ||
      statusTexto.includes("shipped") ||
      statusTexto.includes("enviado")
    ) {
      status = "enviado";
    } else if (
      statusTexto.includes("paid") ||
      statusTexto.includes("pago") ||
      statusTexto.includes("awaiting shipment") ||
      statusTexto.includes("to ship")
    ) {
      status = "pago";
    } else {
      status = "pendente";
    }

    return {
      ok: true,
      dados: [
        {
          pedido: {
            numero_externo: numeroPedido,
            data_venda: dataVenda,
            status,
            imposto_bps: null,
            qualidade: null,
          },
          itens: [
            {
              chave_item: chaveItem,
              produto_id: null,
              sku_externo: sku,
              quantidade,
              preco_unit: precoUnit,
              custo_unit: null,
              embalagem_unit: null,
            },
          ],
          lancamentos,
        },
      ],
    };
  },
};
