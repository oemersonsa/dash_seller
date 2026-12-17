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

// Exportacao de vendas da Loja Integrada (CSV). Valor do Produto e
// unitario; Subtotal fecha a receita dos itens.
const COLUNAS_OBRIGATORIAS = [
  "Número do Pedido",
  "Data",
  "Subtotal",
  "Quantidade Comprada",
];

const ORIGEM = "loja_integrada_vendas";

function semAcento(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function mapearStatus(
  statusPedido: string,
  statusPagamento: string,
): StatusPedido {
  const status = semAcento(statusPedido.toLowerCase());
  const pagamento = semAcento(statusPagamento.toLowerCase());
  if (status.includes("cancelad")) return "cancelado";
  if (status.includes("devolu") || status.includes("reembols")) {
    return "devolvido";
  }
  if (
    status.includes("arquivad") ||
    status.includes("entregue") ||
    status.includes("conclu")
  ) {
    return "entregue";
  }
  if (status.includes("enviado") || status.includes("a caminho")) {
    return "enviado";
  }
  if (status.includes("aguardando")) return "pendente";
  if (
    status.includes("pago") ||
    pagamento.includes("confirmad") ||
    pagamento.includes("pago")
  ) {
    return "pago";
  }
  return "pendente";
}

export const lojaIntegradaVendas: Importador = {
  plataforma: "loja_integrada",
  relatorio: "vendas",
  versao: 1,

  detectar(cabecalhos) {
    return COLUNAS_OBRIGATORIAS.every((coluna) =>
      cabecalhos.includes(coluna),
    );
  },

  normalizar(linha): Resultado<RegistroCanonico[]> {
    const numeroPedido = textoCelula(linha["Número do Pedido"]);
    if (numeroPedido === "") {
      return { ok: false, erro: "Linha sem número do pedido." };
    }

    const dataVenda = converterDataGenerica(linha["Data"]);
    if (!dataVenda) {
      return { ok: false, erro: "Data do pedido inválida." };
    }

    const quantidade = paraInteiroGenerico(
      linha["Quantidade Comprada"],
    );
    if (quantidade === null || quantidade <= 0) {
      return { ok: false, erro: "Quantidade comprada inválida." };
    }

    const precoUnit = paraCentavosGenerico(linha["Valor do Produto"]);
    if (precoUnit === null || precoUnit < 0) {
      return { ok: false, erro: "Valor do produto inválido." };
    }

    const sku =
      textoCelula(linha["SKU"]) || textoCelula(linha["Nome do Produto"]);
    if (sku === "") {
      return { ok: false, erro: "Linha sem SKU nem nome do produto." };
    }
    const chaveItem = sku;

    const diaDaVenda = dataVenda.slice(0, 10);
    const subtotal = paraCentavosGenerico(linha["Subtotal"]);
    const vendaValor = subtotal ?? precoUnit * quantidade;
    if (vendaValor < 0) {
      return { ok: false, erro: "Subtotal negativo." };
    }

    const lancamentos: LancamentoCanonico[] = [
      {
        tipo: "venda",
        valor: vendaValor,
        data: diaDaVenda,
        origem: ORIGEM,
        chave_origem: `venda|${chaveItem}`,
      },
    ];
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

    adicionar("desconto", linha["Desconto"], "desconto_vendedor", -1);
    adicionar("frete-comprador", linha["Valor do Frete"], "frete_comprador", 1);
    adicionar("taxas", linha["Taxas"], "taxa_fixa", -1);

    return {
      ok: true,
      dados: [
        {
          pedido: {
            numero_externo: numeroPedido,
            data_venda: dataVenda,
            status: mapearStatus(
              textoCelula(linha["Status do Pedido"]),
              textoCelula(linha["Status do Pagamento"]),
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
