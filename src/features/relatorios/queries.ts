import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";

const produtoRankingSchema = z.object({
  produto_id: z.uuid(),
  sku_interno: z.string(),
  nome: z.string(),
  faturamento: z.number().int(),
  margem_direta: z.number().int(),
  unidades: z.number().int(),
});

const rankingSchema = z.object({
  por_faturamento: z.array(produtoRankingSchema),
  por_margem: z.array(produtoRankingSchema),
});

export type ProdutoRanking = z.infer<typeof produtoRankingSchema>;
export type RankingProdutos = z.infer<typeof rankingSchema>;

export async function buscarRankingProdutos(entrada: {
  inicio: string;
  fimExclusivo: string;
  lojas: string[] | null;
  limite?: number;
}): Promise<RankingProdutos> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("ranking_produtos", {
    p_inicio: entrada.inicio,
    p_fim: entrada.fimExclusivo,
    p_lojas: entrada.lojas ?? undefined,
    p_limite: entrada.limite ?? 10,
  });
  if (error) {
    console.error("Erro ao buscar ranking", { mensagem: error.message });
    return { por_faturamento: [], por_margem: [] };
  }
  const parsed = rankingSchema.safeParse(data);
  if (!parsed.success) {
    console.error("Resposta inesperada de ranking_produtos", {
      issues: parsed.error.issues.length,
    });
    return { por_faturamento: [], por_margem: [] };
  }
  return parsed.data;
}

const fotoResumoSchema = z.object({
  faturamento_bruto: z.number().int(),
  faturamento_liquido: z.number().int(),
  margem: z.number().int().nullable(),
  margem_pct_bps: z.number().int().nullable(),
  pedidos: z.number().int(),
  unidades: z.number().int(),
  ticket_medio: z.number().int().nullable(),
  cancelamentos: z.number().int(),
  devolucoes: z.number().int(),
  pedidos_prejuizo: z.number().int(),
  por_plataforma: z.array(
    z.object({
      plataforma_id: z.uuid(),
      plataforma_nome: z.string(),
      faturamento_liquido: z.number().int(),
      margem: z.number().int().nullable(),
      pedidos: z.number().int(),
      dados_ate: z.iso.date().nullable(),
    }),
  ),
  meta_faturamento: z.number().int().nullable(),
  meta_margem: z.number().int().nullable(),
});

export type FotoFechamento = z.infer<typeof fotoResumoSchema>;

export type Fechamento = {
  id: string;
  mes: string;
  plataformaId: string | null;
  foto: FotoFechamento;
  fechadoPorNome: string;
  criadoEm: string;
};

export async function buscarFechamento(
  mesIso: string,
  plataformaId: string | null,
): Promise<Fechamento | null> {
  const supabase = await criarClienteServidor();
  const consulta = supabase
    .from("fechamentos")
    .select("id, mes, plataforma_id, foto, fechado_por, criado_em")
    .eq("mes", mesIso);
  const { data } = plataformaId
    ? await consulta.eq("plataforma_id", plataformaId).maybeSingle()
    : await consulta.is("plataforma_id", null).maybeSingle();
  if (!data) return null;

  const fotoParsed = fotoResumoSchema.safeParse(data.foto);
  if (!fotoParsed.success) {
    console.error("Foto de fechamento inválida", {
      issues: fotoParsed.error.issues.length,
    });
    return null;
  }

  let fechadoPorNome = "";
  if (data.fechado_por) {
    const { data: perfil } = await supabase
      .from("perfis_usuario")
      .select("nome")
      .eq("id", data.fechado_por)
      .maybeSingle();
    fechadoPorNome = perfil?.nome ?? "";
  }

  return {
    id: data.id,
    mes: data.mes,
    plataformaId: data.plataforma_id,
    foto: fotoParsed.data,
    fechadoPorNome,
    criadoEm: data.criado_em,
  };
}

export type PedidoNegativo = {
  pedidoId: string;
  numero: string;
  dataVenda: string;
  lojaNome: string;
  margem: number;
  margemPctBps: number | null;
};

export async function listarPedidosMargemNegativa(entrada: {
  inicio: string;
  fimExclusivo: string;
  lojas: string[] | null;
}): Promise<PedidoNegativo[]> {
  const supabase = await criarClienteServidor();

  let consultaPedidos = supabase
    .from("pedidos")
    .select("id, numero_externo, data_venda, loja_id, lojas(nome)")
    .gte("data_venda", entrada.inicio)
    .lt("data_venda", entrada.fimExclusivo);
  if (entrada.lojas) {
    consultaPedidos = consultaPedidos.in("loja_id", entrada.lojas);
  }
  const { data: pedidos } = await consultaPedidos;
  const listaPedidos = pedidos ?? [];
  if (listaPedidos.length === 0) return [];

  const { data: margens } = await supabase
    .from("v_pedido_margem")
    .select("pedido_id, margem, margem_pct_bps")
    .in(
      "pedido_id",
      listaPedidos.map((pedido) => pedido.id),
    )
    .lt("margem", 0)
    .order("margem", { ascending: true })
    .limit(1000);

  const pedidoPorId = new Map(listaPedidos.map((p) => [p.id, p]));
  return (margens ?? []).flatMap((margem) => {
    const pedido = pedidoPorId.get(margem.pedido_id);
    if (!pedido || margem.margem === null) return [];
    return [
      {
        pedidoId: pedido.id,
        numero: pedido.numero_externo,
        dataVenda: pedido.data_venda,
        lojaNome: pedido.lojas?.nome ?? "",
        margem: margem.margem,
        margemPctBps: margem.margem_pct_bps,
      },
    ];
  });
}

export type MotivoContagem = { motivo: string; quantidade: number };

function contarMotivos(
  linhas: { motivo: string }[],
): MotivoContagem[] {
  const contagem = new Map<string, number>();
  for (const linha of linhas) {
    contagem.set(linha.motivo, (contagem.get(linha.motivo) ?? 0) + 1);
  }
  return [...contagem.entries()]
    .map(([motivo, quantidade]) => ({ motivo, quantidade }))
    .sort((a, b) => b.quantidade - a.quantidade);
}

export async function listarMotivos(entrada: {
  inicio: string;
  fimExclusivo: string;
}): Promise<{
  devolucoes: MotivoContagem[];
  cancelamentos: MotivoContagem[];
}> {
  const supabase = await criarClienteServidor();
  const [devolucoes, cancelamentos] = await Promise.all([
    supabase
      .from("devolucoes")
      .select("motivo")
      .gte("data_abertura", entrada.inicio)
      .lt("data_abertura", entrada.fimExclusivo),
    supabase
      .from("cancelamentos")
      .select("motivo")
      .gte("data", entrada.inicio)
      .lt("data", entrada.fimExclusivo),
  ]);
  return {
    devolucoes: contarMotivos(devolucoes.data ?? []),
    cancelamentos: contarMotivos(cancelamentos.data ?? []),
  };
}
