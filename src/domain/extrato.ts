import type { TipoLancamento } from "./status";

// Monta a cascata do extrato do pedido (docs/04-visual.md): cada
// lancamento vira uma linha; custo, embalagem e imposto fecham a
// margem. A soma e conferida contra a margem da v_pedido_margem.

export type LancamentoExtrato = {
  tipo: string;
  valor: number;
};

export type ItemExtrato = {
  quantidade: number;
  custo_unit: number | null;
  embalagem_unit: number | null;
};

export const rotulosLancamento: Record<TipoLancamento, string> = {
  venda: "Venda",
  frete_comprador: "Frete pago pelo comprador",
  subsidio_plataforma: "Subsídio da plataforma",
  comissao: "Comissão",
  taxa_fixa: "Taxa fixa",
  frete_vendedor: "Frete do vendedor",
  desconto_vendedor: "Desconto do vendedor",
  anuncio: "Anúncio",
  reembolso: "Reembolso",
  frete_devolucao: "Frete de devolução",
  multa: "Multa",
  estorno_taxa: "Estorno de tarifa",
  ajuste: "Ajuste",
};

export function rotuloLancamento(tipo: string): string {
  return rotulosLancamento[tipo as TipoLancamento] ?? tipo;
}

export type ExtratoMontado = {
  totalLancamentos: number;
  custoTotal: number | null;
  embalagemTotal: number | null;
  margemCalculada: number | null;
  confere: boolean | null;
  itensSemCusto: number;
};

export function montarExtrato(entrada: {
  lancamentos: LancamentoExtrato[];
  itens: ItemExtrato[];
  impostoValor: number | null;
  margemView: number | null;
}): ExtratoMontado {
  const totalLancamentos = entrada.lancamentos.reduce(
    (soma, lancamento) => soma + lancamento.valor,
    0,
  );
  const itensSemCusto = entrada.itens.filter(
    (item) => item.custo_unit === null,
  ).length;

  if (entrada.margemView === null) {
    return {
      totalLancamentos,
      custoTotal: null,
      embalagemTotal: null,
      margemCalculada: null,
      confere: null,
      itensSemCusto,
    };
  }

  const custoTotal = entrada.itens.reduce(
    (soma, item) => soma + (item.custo_unit ?? 0) * item.quantidade,
    0,
  );
  const embalagemTotal = entrada.itens.reduce(
    (soma, item) => soma + (item.embalagem_unit ?? 0) * item.quantidade,
    0,
  );
  const margemCalculada =
    totalLancamentos -
    custoTotal -
    embalagemTotal -
    (entrada.impostoValor ?? 0);

  return {
    totalLancamentos,
    custoTotal,
    embalagemTotal,
    margemCalculada,
    confere: margemCalculada === entrada.margemView,
    itensSemCusto,
  };
}
