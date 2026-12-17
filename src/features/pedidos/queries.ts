import { z } from "zod";
import { statusPedido } from "@/domain/status";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { criarClienteServidor } from "@/lib/supabase/server";
import { itensPorPagina, type FiltrosPedidos } from "./filtros";

const pedidoResumoSchema = z.object({
  id: z.uuid(),
  numero_externo: z.string(),
  data_venda: z.iso.datetime({ offset: true }),
  status: z.enum(statusPedido),
  loja_id: z.uuid(),
  loja_nome: z.string(),
  plataforma_id: z.uuid(),
  plataforma_nome: z.string(),
  faturamento_bruto: z.number().int(),
  margem: z.number().int().nullable(),
  margem_pct_bps: z.number().int().nullable(),
  margem_provisoria: z.boolean().nullable(),
});

const resultadoBuscaSchema = z.object({
  total: z.number().int().nonnegative(),
  faturamento_total: z.number().int(),
  margem_total: z.number().int().nullable(),
  pedidos: z.array(pedidoResumoSchema),
});

export type PedidoResumo = z.infer<typeof pedidoResumoSchema>;
export type ResultadoBuscaPedidos = z.infer<typeof resultadoBuscaSchema>;

const resultadoVazio: ResultadoBuscaPedidos = {
  total: 0,
  faturamento_total: 0,
  margem_total: null,
  pedidos: [],
};

export async function buscarPedidos(
  filtros: FiltrosPedidos,
): Promise<ResultadoBuscaPedidos> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("buscar_pedidos", {
    p_loja_id: filtros.lojaId || undefined,
    p_plataforma_id: undefined,
    p_status: filtros.status || undefined,
    p_inicio: filtros.de ? `${filtros.de}T00:00:00-03:00` : undefined,
    p_fim: filtros.ate ? `${filtros.ate}T00:00:00-03:00` : undefined,
    p_busca: filtros.busca || undefined,
    p_pagina: filtros.pagina,
    p_por_pagina: itensPorPagina,
  });

  if (error) {
    console.error("Erro ao buscar pedidos", { mensagem: error.message });
    return resultadoVazio;
  }

  const parsed = resultadoBuscaSchema.safeParse(data);
  if (!parsed.success) {
    console.error("Resposta inesperada de buscar_pedidos", {
      issues: parsed.error.issues.length,
    });
    return resultadoVazio;
  }
  return parsed.data;
}

export type ItemDetalhe = {
  id: string;
  chaveItem: string;
  produtoId: string | null;
  skuExterno: string;
  skuInterno: string | null;
  quantidade: number;
  precoUnit: number;
  custoUnit: number | null;
  embalagemUnit: number | null;
};

export type LancamentoDetalhe = {
  id: string;
  tipo: string;
  valor: number;
  data: string;
  origem: string;
  chaveOrigem: string;
  importacaoId: string | null;
};

export type PendenciaResumo = {
  id: string;
  tipo: string;
  detalhe: string;
  resolvidaEm: string | null;
};

export type ImportacaoVinculada = {
  id: string;
  nomeArquivo: string;
  relatorio: string;
  aplicadoEm: string | null;
};

export type PedidoDetalhe = {
  id: string;
  numeroExterno: string;
  dataVenda: string;
  status: string;
  impostoBps: number;
  lojaNome: string;
  plataformaNome: string;
  margem: {
    faturamento_bruto: number;
    soma_lancamentos: number;
    custo_total: number;
    embalagem_total: number;
    imposto_valor: number;
    margem: number;
    margem_pct_bps: number | null;
    margem_provisoria: boolean;
  } | null;
  itens: ItemDetalhe[];
  lancamentos: LancamentoDetalhe[];
  pendencias: PendenciaResumo[];
  importacoes: ImportacaoVinculada[];
};

export async function buscarPedidoDetalhe(
  pedidoId: string,
): Promise<PedidoDetalhe | null> {
  const perfil = await buscarPerfilAtual();
  const ehOperador = perfil?.papel === "operador";
  const supabase = await criarClienteServidor();

  const { data: pedido } = await supabase
    .from("pedidos")
    .select(
      "id, numero_externo, data_venda, status, imposto_bps, lojas(nome, plataformas(nome))",
    )
    .eq("id", pedidoId)
    .single();
  if (!pedido) {
    return null;
  }

  const margemResposta = ehOperador
    ? { data: null }
    : await supabase
        .from("v_pedido_margem")
        .select("*")
        .eq("pedido_id", pedidoId)
        .single();

  const itens: ItemDetalhe[] = ehOperador
    ? (
        (
          await supabase
            .from("v_itens_pedido_operador")
            .select(
              "id, chave_item, produto_id, sku_externo, quantidade, preco_unit",
            )
            .eq("pedido_id", pedidoId)
            .order("chave_item")
        ).data ?? []
      ).map((item) => ({
        id: item.id,
        chaveItem: item.chave_item,
        produtoId: item.produto_id,
        skuExterno: item.sku_externo,
        skuInterno: null,
        quantidade: item.quantidade,
        precoUnit: item.preco_unit,
        custoUnit: null,
        embalagemUnit: null,
      }))
    : (
        (
          await supabase
            .from("itens_pedido")
            .select(
              "id, chave_item, produto_id, sku_externo, quantidade, preco_unit, custo_unit, embalagem_unit, produtos(sku_interno)",
            )
            .eq("pedido_id", pedidoId)
            .order("chave_item")
        ).data ?? []
      ).map((item) => ({
        id: item.id,
        chaveItem: item.chave_item,
        produtoId: item.produto_id,
        skuExterno: item.sku_externo,
        skuInterno: item.produtos?.sku_interno ?? null,
        quantidade: item.quantidade,
        precoUnit: item.preco_unit,
        custoUnit: item.custo_unit,
        embalagemUnit: item.embalagem_unit,
      }));

  const [lancamentosResposta, pendenciasResposta] = await Promise.all([
    supabase
      .from("lancamentos")
      .select(
        "id, tipo, valor, data, origem, chave_origem, importacao_id, importacoes(nome_arquivo, relatorio, aplicado_em)",
      )
      .eq("pedido_id", pedidoId)
      .order("data")
      .order("id"),
    supabase
      .from("pendencias")
      .select("id, tipo, detalhe, resolvida_em")
      .eq("pedido_id", pedidoId)
      .order("criado_em", { ascending: false }),
  ]);

  const lancamentos: LancamentoDetalhe[] = (
    lancamentosResposta.data ?? []
  ).map((lancamento) => ({
    id: lancamento.id,
    tipo: lancamento.tipo,
    valor: lancamento.valor,
    data: lancamento.data,
    origem: lancamento.origem,
    chaveOrigem: lancamento.chave_origem,
    importacaoId: lancamento.importacao_id,
  }));

  const importacoesPorId = new Map<string, ImportacaoVinculada>();
  for (const lancamento of lancamentosResposta.data ?? []) {
    if (lancamento.importacao_id && lancamento.importacoes) {
      importacoesPorId.set(lancamento.importacao_id, {
        id: lancamento.importacao_id,
        nomeArquivo: lancamento.importacoes.nome_arquivo,
        relatorio: lancamento.importacoes.relatorio,
        aplicadoEm: lancamento.importacoes.aplicado_em,
      });
    }
  }

  const margemBruta = margemResposta.data;
  const margem = margemBruta
    ? {
        faturamento_bruto: margemBruta.faturamento_bruto,
        soma_lancamentos: margemBruta.soma_lancamentos,
        custo_total: margemBruta.custo_total,
        embalagem_total: margemBruta.embalagem_total,
        imposto_valor: margemBruta.imposto_valor ?? 0,
        margem: margemBruta.margem ?? 0,
        margem_pct_bps: margemBruta.margem_pct_bps,
        margem_provisoria: margemBruta.margem_provisoria,
      }
    : null;

  return {
    id: pedido.id,
    numeroExterno: pedido.numero_externo,
    dataVenda: pedido.data_venda,
    status: pedido.status,
    impostoBps: pedido.imposto_bps,
    lojaNome: pedido.lojas?.nome ?? "",
    plataformaNome: pedido.lojas?.plataformas?.nome ?? "",
    margem,
    itens,
    lancamentos,
    pendencias: (pendenciasResposta.data ?? []).map((pendencia) => ({
      id: pendencia.id,
      tipo: pendencia.tipo,
      detalhe: pendencia.detalhe,
      resolvidaEm: pendencia.resolvida_em,
    })),
    importacoes: [...importacoesPorId.values()],
  };
}
