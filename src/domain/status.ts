// Valores de dominio em docs/01-produto.md (espelhados nos checks do banco).

export const statusPedido = [
  "pendente",
  "pago",
  "enviado",
  "entregue",
  "cancelado",
  "devolucao_aberta",
  "devolvido_parcial",
  "devolvido",
] as const;

export type StatusPedido = (typeof statusPedido)[number];

export const rotulosStatusPedido: Record<StatusPedido, string> = {
  pendente: "Pendente",
  pago: "Pago",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
  devolucao_aberta: "Devolução aberta",
  devolvido_parcial: "Devolvido parcial",
  devolvido: "Devolvido",
};

// Ordem para a regra "importacao nunca faz o status regredir".
const ordemStatus: Record<StatusPedido, number> = {
  pendente: 0,
  pago: 1,
  enviado: 2,
  entregue: 3,
  devolucao_aberta: 4,
  devolvido_parcial: 4,
  devolvido: 5,
  cancelado: 5,
};

export function ordemDoStatus(status: StatusPedido): number {
  return ordemStatus[status];
}

export const tiposLancamento = [
  "venda",
  "frete_comprador",
  "subsidio_plataforma",
  "comissao",
  "taxa_fixa",
  "frete_vendedor",
  "desconto_vendedor",
  "anuncio",
  "reembolso",
  "frete_devolucao",
  "multa",
  "estorno_taxa",
  "ajuste",
] as const;

export type TipoLancamento = (typeof tiposLancamento)[number];
