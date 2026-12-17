import { converterReaisParaCentavos } from "@/domain/dinheiro";
import type { StatusPedido } from "@/domain/status";
import type {
  Importador,
  LancamentoCanonico,
  RegistroCanonico,
  Resultado,
} from "./tipos";

// Relatorio "Vendas" do Mercado Livre (aba "Vendas BR").
// Cabecalho na linha 6; 5 linhas de titulo antes. So as colunas
// mapeadas abaixo sao lidas — dados pessoais do comprador (colunas
// 29-41) nunca sao tocados.
const COLUNAS_OBRIGATORIAS = [
  "N.º de venda",
  "Data de venda",
  "Estado",
  "Tarifa de venda e impostos (BRL)",
  "Preço unitário de venda do anúncio (BRL)",
];

const ORIGEM = "mercado_livre_vendas";

const MESES = new Map([
  ["janeiro", 1],
  ["fevereiro", 2],
  ["marco", 3],
  ["abril", 4],
  ["maio", 5],
  ["junho", 6],
  ["julho", 7],
  ["agosto", 8],
  ["setembro", 9],
  ["outubro", 10],
  ["novembro", 11],
  ["dezembro", 12],
]);

function semAcento(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function montarData(
  ano: number,
  mes: number,
  dia: number,
  hora: number,
  minuto: number,
  segundo: number,
): string | null {
  // O relatorio vem em horario de Brasilia (UTC-3 fixo desde 2019):
  // os componentes sao hora local, entao o offset entra explicito.
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  if (
    mes < 1 ||
    mes > 12 ||
    dia < 1 ||
    dia > diasNoMes ||
    hora > 23 ||
    minuto > 59 ||
    segundo > 59
  ) {
    return null;
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${ano}-${pad(mes)}-${pad(dia)}T${pad(hora)}:${pad(minuto)}:${pad(segundo)}-03:00`;
}

export function converterDataMercadoLivre(
  valor: unknown,
): string | null {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return valor.toISOString();
  }
  if (typeof valor === "number" && Number.isFinite(valor)) {
    // Serial do Excel: dias desde 1899-12-30.
    const ms = Date.UTC(1899, 11, 30) + Math.round(valor * 86400000);
    const data = new Date(ms);
    return Number.isNaN(data.getTime()) ? null : data.toISOString();
  }
  if (typeof valor !== "string") {
    return null;
  }

  const texto = valor.trim();
  const longo =
    /^(\d{1,2}) de ([a-zç]+) de (\d{4})(?:\s*(?:às?\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?)?(?:\s*hs\.?)?$/i.exec(
      texto,
    );
  if (longo) {
    const mes = MESES.get(semAcento(longo[2].toLowerCase()));
    if (!mes) return null;
    return montarData(
      Number(longo[3]),
      mes,
      Number(longo[1]),
      Number(longo[4] ?? 0),
      Number(longo[5] ?? 0),
      Number(longo[6] ?? 0),
    );
  }

  const curto =
    /^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(
      texto,
    );
  if (curto) {
    return montarData(
      Number(curto[3]),
      Number(curto[2]),
      Number(curto[1]),
      Number(curto[4] ?? 0),
      Number(curto[5] ?? 0),
      Number(curto[6] ?? 0),
    );
  }

  if (/^\d{4}-\d{2}-\d{2}([T ].*)?$/.test(texto)) {
    return texto.includes("T") || texto.includes(" ")
      ? texto
      : `${texto}T00:00:00-03:00`;
  }
  return null;
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function paraCentavos(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return Math.round(valor * 100);
  }
  if (typeof valor === "string" && valor.trim() !== "") {
    return converterReaisParaCentavos(valor);
  }
  return null;
}

function paraInteiro(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return Math.round(valor);
  }
  if (typeof valor === "string" && valor.trim() !== "") {
    const n = Number(valor.trim().replace(",", "."));
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  return null;
}

function mapearStatus(estadoBruto: string): StatusPedido {
  const estado = semAcento(estadoBruto.toLowerCase());
  if (estado.includes("aguardando")) return "pendente";
  if (estado.includes("cancelad")) return "cancelado";
  if (estado.includes("devolu")) return "devolvido";
  if (estado.includes("entregue") || estado.includes("finalizad")) {
    return "entregue";
  }
  if (
    estado.includes("a caminho") ||
    estado.includes("enviado") ||
    estado.includes("despachad") ||
    estado.includes("transito")
  ) {
    return "enviado";
  }
  if (estado.includes("pago") || estado.includes("confirmad")) {
    return "pago";
  }
  return "pendente";
}

export const mercadoLivreVendas: Importador = {
  plataforma: "mercado_livre",
  relatorio: "vendas",
  versao: 1,

  detectar(cabecalhos) {
    return COLUNAS_OBRIGATORIAS.every((coluna) =>
      cabecalhos.includes(coluna),
    );
  },

  localizarCabecalho(linhas) {
    return linhas.findIndex((linha) =>
      linha.some((celula) => String(celula ?? "").trim() === "N.º de venda"),
    );
  },

  normalizar(linha): Resultado<RegistroCanonico[]> {
    const numeroVenda = texto(linha["N.º de venda"]);
    if (numeroVenda === "") {
      return { ok: false, erro: "Linha sem N.º de venda." };
    }

    const dataVenda = converterDataMercadoLivre(linha["Data de venda"]);
    if (!dataVenda) {
      return { ok: false, erro: "Data de venda inválida." };
    }

    const quantidade = paraInteiro(linha["Unidades"]);
    if (quantidade === null || quantidade <= 0) {
      return { ok: false, erro: "Quantidade (Unidades) inválida." };
    }

    const receitaProdutos = paraCentavos(
      linha["Receita por produtos (BRL)"],
    );
    let precoUnit = paraCentavos(
      linha["Preço unitário de venda do anúncio (BRL)"],
    );
    if (precoUnit === null && receitaProdutos !== null) {
      precoUnit = Math.round(receitaProdutos / quantidade);
    }
    if (precoUnit === null || precoUnit < 0) {
      return { ok: false, erro: "Preço unitário inválido." };
    }

    const anuncio = texto(linha["# de anúncio"]);
    const sku =
      texto(linha["SKU"]) || (anuncio ? `anuncio-${anuncio}` : "");
    if (sku === "") {
      return { ok: false, erro: "Linha sem SKU nem número de anúncio." };
    }
    const chaveItem = `${sku}|${anuncio || "-"}`;

    const diaDaVenda = dataVenda.slice(0, 10);
    const lancamentos: LancamentoCanonico[] = [];
    const adicionar = (
      coluna: string,
      valorBruto: unknown,
      tipoNegativo: LancamentoCanonico["tipo"],
      tipoPositivo: LancamentoCanonico["tipo"],
    ) => {
      const centavos = paraCentavos(valorBruto);
      if (centavos === null || centavos === 0) return;
      lancamentos.push({
        tipo: centavos < 0 ? tipoNegativo : tipoPositivo,
        valor: centavos,
        data: diaDaVenda,
        origem: ORIGEM,
        chave_origem: `${coluna}|${chaveItem}`,
      });
    };

    const vendaValor = receitaProdutos ?? precoUnit * quantidade;
    if (vendaValor < 0) {
      return { ok: false, erro: "Receita por produtos negativa." };
    }
    lancamentos.push({
      tipo: "venda",
      valor: vendaValor,
      data: diaDaVenda,
      origem: ORIGEM,
      chave_origem: `venda|${chaveItem}`,
    });
    adicionar(
      "tarifa",
      linha["Tarifa de venda e impostos (BRL)"],
      "comissao",
      "ajuste",
    );
    adicionar(
      "receita-envio",
      linha["Receita por envio (BRL)"],
      "ajuste",
      "frete_comprador",
    );
    adicionar(
      "tarifa-envio",
      linha["Tarifas de envio (BRL)"],
      "frete_vendedor",
      "ajuste",
    );
    adicionar(
      "descontos",
      linha["Descontos e bônus"],
      "desconto_vendedor",
      "subsidio_plataforma",
    );
    adicionar(
      "cancelamentos",
      linha["Cancelamentos e reembolsos (BRL)"],
      "reembolso",
      "ajuste",
    );

    return {
      ok: true,
      dados: [
        {
          pedido: {
            numero_externo: numeroVenda,
            data_venda: dataVenda,
            status: mapearStatus(texto(linha["Estado"])),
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
