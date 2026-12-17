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

// Exportacao de pedidos da SHEIN: a linha 1 traz os grupos, a linha 2
// e o cabecalho real. Valores monetarios sao magnitudes positivas
// (comissao, descontos e frete entram negativos pelo nosso sinal);
// a receita estimada fecha em preco - comissao - descontos - frete.
const COLUNAS_OBRIGATORIAS = [
  "Número do pedido",
  "Data e hora de criação do pedido",
  "Preço do produto",
  "Receita estimada de mercadorias",
];

const ORIGEM = "shein_vendas";

function semAcento(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function mapearStatus(statusBruto: string): StatusPedido {
  const status = semAcento(statusBruto.toLowerCase());
  if (status.includes("cancelad")) return "cancelado";
  if (status.includes("reembols") || status.includes("devolu")) {
    return "devolvido";
  }
  if (status.includes("entregue") || status.includes("conclu")) {
    return "entregue";
  }
  if (status.includes("enviado") || status.includes("a caminho")) {
    return "enviado";
  }
  if (status.includes("aguardando")) return "pendente";
  if (status.includes("pago") || status.includes("confirmad")) {
    return "pago";
  }
  return "pendente";
}

export const sheinVendas: Importador = {
  plataforma: "shein",
  relatorio: "vendas",
  versao: 1,

  detectar(cabecalhos) {
    return COLUNAS_OBRIGATORIAS.every((coluna) =>
      cabecalhos.includes(coluna),
    );
  },

  localizarCabecalho(linhas) {
    return linhas.findIndex((linha) =>
      linha.some(
        (celula) =>
          String(celula ?? "").trim() === "Número do pedido",
      ),
    );
  },

  normalizar(linha): Resultado<RegistroCanonico[]> {
    const numeroPedido = textoCelula(linha["Número do pedido"]);
    if (numeroPedido === "") {
      return { ok: false, erro: "Linha sem número do pedido." };
    }

    const dataVenda = converterDataGenerica(
      linha["Data e hora de criação do pedido"],
    );
    if (!dataVenda) {
      return { ok: false, erro: "Data e hora de criação inválidas." };
    }

    const quantidade = paraInteiroGenerico(
      linha["Número de artigos vendidos"],
    );
    if (quantidade === null || quantidade <= 0) {
      return { ok: false, erro: "Número de artigos vendidos inválido." };
    }

    const precoUnit = paraCentavosGenerico(linha["Preço do produto"]);
    if (precoUnit === null || precoUnit < 0) {
      return { ok: false, erro: "Preço do produto inválido." };
    }

    const sku =
      textoCelula(linha["SKU do vendedor"]) ||
      textoCelula(linha["SHEIN-SKU"]) ||
      textoCelula(linha["Nome do produto"]);
    if (sku === "") {
      return { ok: false, erro: "Linha sem SKU do vendedor." };
    }
    const chaveItem = sku;

    const diaDaVenda = dataVenda.slice(0, 10);
    const lancamentos: LancamentoCanonico[] = [
      {
        tipo: "venda",
        valor: precoUnit * quantidade,
        data: diaDaVenda,
        origem: ORIGEM,
        chave_origem: `venda|${chaveItem}`,
      },
    ];
    const adicionarNegativo = (
      coluna: string,
      valorBruto: unknown,
      tipo: LancamentoCanonico["tipo"],
    ) => {
      const magnitude = paraMagnitudeCentavos(valorBruto);
      if (magnitude === null || magnitude === 0) return;
      lancamentos.push({
        tipo,
        valor: -magnitude,
        data: diaDaVenda,
        origem: ORIGEM,
        chave_origem: `${coluna}|${chaveItem}`,
      });
    };

    adicionarNegativo("comissao", linha["Comissão"], "comissao");
    adicionarNegativo(
      "desconto-campanha",
      linha["Desconto de campanha da loja"],
      "desconto_vendedor",
    );
    adicionarNegativo("cupom", linha["Valor do cupom"], "desconto_vendedor");
    adicionarNegativo(
      "frete-vendedor",
      linha["Taxa de intermediação de frete"],
      "frete_vendedor",
    );
    adicionarNegativo(
      "taxa-operacao",
      linha["Taxa de operação de estocagem"],
      "taxa_fixa",
    );

    return {
      ok: true,
      dados: [
        {
          pedido: {
            numero_externo: numeroPedido,
            data_venda: dataVenda,
            status: mapearStatus(textoCelula(linha["Status do pedido"])),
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
