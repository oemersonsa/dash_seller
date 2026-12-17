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

// Relatorio de pedidos da Shopee ("Order.all", aba orders).
// Valores monetarios vem como texto positivo; o sinal do lancamento
// e nosso (custos/taxas viram negativos).
const COLUNAS_OBRIGATORIAS = [
  "ID do pedido",
  "Data de criação do pedido",
  "Subtotal do produto",
  "Quantidade",
];

const ORIGEM = "shopee_vendas";

function semAcento(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function mapearStatus(
  statusPedido: string,
  statusDevolucao: string,
  devolvida: number,
  quantidade: number,
): StatusPedido {
  const status = semAcento(statusPedido.toLowerCase());
  const devolucao = semAcento(statusDevolucao.toLowerCase());
  if (status.includes("cancelad")) return "cancelado";
  if (
    devolvida > 0 &&
    (devolucao.includes("aprovad") ||
      devolucao.includes("conclu") ||
      devolucao.includes("reembols") ||
      devolucao.includes("devolu"))
  ) {
    return devolvida >= quantidade ? "devolvido" : "devolvido_parcial";
  }
  if (status.includes("conclu") || status.includes("entregue")) {
    return "entregue";
  }
  if (status.includes("a caminho") || status.includes("enviado")) {
    return "enviado";
  }
  if (status.includes("aguardando")) return "pendente";
  if (status.includes("pago") || status.includes("confirmad")) {
    return "pago";
  }
  return "pendente";
}

export const shopeeVendas: Importador = {
  plataforma: "shopee",
  relatorio: "vendas",
  versao: 1,

  detectar(cabecalhos) {
    return COLUNAS_OBRIGATORIAS.every((coluna) =>
      cabecalhos.includes(coluna),
    );
  },

  normalizar(linha): Resultado<RegistroCanonico[]> {
    const numeroPedido = textoCelula(linha["ID do pedido"]);
    if (numeroPedido === "") {
      return { ok: false, erro: "Linha sem ID do pedido." };
    }

    const dataVenda = converterDataGenerica(
      linha["Data de criação do pedido"],
    );
    if (!dataVenda) {
      return { ok: false, erro: "Data de criação do pedido inválida." };
    }

    const quantidade = paraInteiroGenerico(linha["Quantidade"]);
    if (quantidade === null || quantidade <= 0) {
      return { ok: false, erro: "Quantidade inválida." };
    }

    const subtotalProduto = paraCentavosGenerico(
      linha["Subtotal do produto"],
    );
    let precoUnit = paraCentavosGenerico(linha["Preço acordado"]);
    if (precoUnit === null && subtotalProduto !== null) {
      precoUnit = Math.round(subtotalProduto / quantidade);
    }
    if (precoUnit === null || precoUnit < 0) {
      return { ok: false, erro: "Preço acordado inválido." };
    }

    const sku =
      textoCelula(linha["Número de referência SKU"]) ||
      textoCelula(linha["Nº de referência do SKU principal"]) ||
      textoCelula(linha["Nome do Produto"]);
    if (sku === "") {
      return { ok: false, erro: "Linha sem referência de SKU." };
    }
    const chaveItem = sku;

    const diaDaVenda = dataVenda.slice(0, 10);
    const lancamentos: LancamentoCanonico[] = [];
    const adicionar = (
      coluna: string,
      valorBruto: unknown,
      tipo: LancamentoCanonico["tipo"],
      sinal: 1 | -1,
    ) => {
      const magnitude = paraMagnitudeCentavos(valorBruto);
      if (magnitude === null || magnitude === 0) return;
      lancamentos.push({
        tipo,
        valor: sinal * magnitude,
        data: diaDaVenda,
        origem: ORIGEM,
        chave_origem: `${coluna}|${chaveItem}`,
      });
    };

    const vendaValor = subtotalProduto ?? precoUnit * quantidade;
    if (vendaValor < 0) {
      return { ok: false, erro: "Subtotal do produto negativo." };
    }
    lancamentos.push({
      tipo: "venda",
      valor: vendaValor,
      data: diaDaVenda,
      origem: ORIGEM,
      chave_origem: `venda|${chaveItem}`,
    });
    adicionar("desconto-vendedor", linha["Desconto do vendedor"], "desconto_vendedor", -1);
    adicionar("frete-comprador", linha["Taxa de envio pagas pelo comprador"], "frete_comprador", 1);
    adicionar("frete-vendedor", linha["Total de frete pago pela loja"], "frete_vendedor", -1);
    adicionar("taxa-transacao", linha["Taxa de transação"], "taxa_fixa", -1);
    adicionar("comissao", linha["Taxa de comissão líquida"], "comissao", -1);

    const devolvida = paraInteiroGenerico(
      linha["Returned quantity"],
    ) ?? 0;

    return {
      ok: true,
      dados: [
        {
          pedido: {
            numero_externo: numeroPedido,
            data_venda: dataVenda,
            status: mapearStatus(
              textoCelula(linha["Status do pedido"]),
              textoCelula(linha["Status da Devolução / Reembolso"]),
              devolvida,
              quantidade,
            ),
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
