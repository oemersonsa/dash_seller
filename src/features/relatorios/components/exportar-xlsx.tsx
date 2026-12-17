"use client";

import type { PontoSerie } from "@/features/painel/queries";
import type {
  MotivoContagem,
  PedidoNegativo,
  ProdutoRanking,
} from "../queries";

export type ResumoExportavel = {
  faturamento_bruto: number;
  faturamento_liquido: number;
  margem: number | null;
  margem_pct_bps: number | null;
  pedidos: number;
  unidades: number;
  ticket_medio: number | null;
  cancelamentos: number;
  devolucoes: number;
  pedidos_prejuizo: number;
};

export type PorPlataformaExportavel = {
  plataforma_nome: string;
  faturamento_liquido: number;
  margem: number | null;
  pedidos: number;
  dados_ate: string | null;
};

function reais(centavos: number | null): number | null {
  return centavos === null ? null : centavos / 100;
}

export function ExportarXlsx({
  mesRotulo,
  resumo,
  resumoAnterior,
  resumoAnoAnterior,
  porPlataforma,
  serie,
  rankingFaturamento,
  rankingMargem,
  pedidosNegativos,
  motivosDevolucao,
  motivosCancelamento,
}: {
  mesRotulo: string;
  resumo: ResumoExportavel;
  resumoAnterior: ResumoExportavel;
  resumoAnoAnterior: ResumoExportavel;
  porPlataforma: PorPlataformaExportavel[];
  serie: PontoSerie[];
  rankingFaturamento: ProdutoRanking[];
  rankingMargem: ProdutoRanking[];
  pedidosNegativos: PedidoNegativo[];
  motivosDevolucao: MotivoContagem[];
  motivosCancelamento: MotivoContagem[];
}) {
  async function exportar() {
    const XLSX = await import("xlsx");
    const workbook = XLSX.utils.book_new();

    const linha = (
      rotulo: string,
      atual: number | null,
      anterior: number | null,
      anoAnterior: number | null,
      ehDinheiro = true,
    ) => ({
      Indicador: rotulo,
      Atual: ehDinheiro ? reais(atual) : atual,
      Anterior: ehDinheiro ? reais(anterior) : anterior,
      AnoAnterior: ehDinheiro ? reais(anoAnterior) : anoAnterior,
    });

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet([
        linha("Faturamento bruto", resumo.faturamento_bruto, resumoAnterior.faturamento_bruto, resumoAnoAnterior.faturamento_bruto),
        linha("Faturamento líquido", resumo.faturamento_liquido, resumoAnterior.faturamento_liquido, resumoAnoAnterior.faturamento_liquido),
        linha("Margem", resumo.margem, resumoAnterior.margem, resumoAnoAnterior.margem),
        linha("Margem % (bps)", resumo.margem_pct_bps, resumoAnterior.margem_pct_bps, resumoAnoAnterior.margem_pct_bps, false),
        linha("Pedidos válidos", resumo.pedidos, resumoAnterior.pedidos, resumoAnoAnterior.pedidos, false),
        linha("Unidades", resumo.unidades, resumoAnterior.unidades, resumoAnoAnterior.unidades, false),
        linha("Ticket médio", resumo.ticket_medio, resumoAnterior.ticket_medio, resumoAnoAnterior.ticket_medio),
        linha("Cancelamentos", resumo.cancelamentos, resumoAnterior.cancelamentos, resumoAnoAnterior.cancelamentos, false),
        linha("Devoluções", resumo.devolucoes, resumoAnterior.devolucoes, resumoAnoAnterior.devolucoes, false),
        linha("Pedidos com prejuízo", resumo.pedidos_prejuizo, resumoAnterior.pedidos_prejuizo, resumoAnoAnterior.pedidos_prejuizo, false),
      ]),
      "Resumo",
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        porPlataforma.map((plataforma) => ({
          Plataforma: plataforma.plataforma_nome,
          FaturamentoLiquido: reais(plataforma.faturamento_liquido),
          Margem: reais(plataforma.margem),
          Pedidos: plataforma.pedidos,
          DadosAte: plataforma.dados_ate ?? "",
        })),
      ),
      "PorPlataforma",
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        serie.map((ponto) => ({
          Rotulo: ponto.rotulo,
          LiquidoAtual: reais(ponto.atual_liquido),
          MargemAtual: reais(ponto.atual_margem),
          LiquidoAnterior: reais(ponto.anterior_liquido),
          MargemAnterior: reais(ponto.anterior_margem),
        })),
      ),
      "EvolucaoDiaria",
    );

    const linhaRanking = (produto: ProdutoRanking) => ({
      SKU: produto.sku_interno,
      Produto: produto.nome,
      Faturamento: reais(produto.faturamento),
      MargemDiretaItem: reais(produto.margem_direta),
      Unidades: produto.unidades,
    });
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(rankingFaturamento.map(linhaRanking)),
      "RankingFaturamento",
    );
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(rankingMargem.map(linhaRanking)),
      "RankingMargem",
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        pedidosNegativos.map((pedido) => ({
          Pedido: pedido.numero,
          Data: pedido.dataVenda,
          Loja: pedido.lojaNome,
          Margem: reais(pedido.margem),
          MargemPctBps: pedido.margemPctBps,
        })),
      ),
      "MargemNegativa",
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(motivosDevolucao),
      "MotivosDevolucao",
    );
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(motivosCancelamento),
      "MotivosCancelamento",
    );

    XLSX.writeFile(workbook, `relatorio-${mesRotulo}.xlsx`);
  }

  return (
    <button
      type="button"
      onClick={() => void exportar()}
      className="flex min-h-11 items-center justify-center rounded-md border border-tinta/20 bg-superficie px-4 font-medium text-tinta hover:bg-fundo"
    >
      Exportar XLSX
    </button>
  );
}
