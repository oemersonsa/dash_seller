import { criarClienteServidor } from "@/lib/supabase/server";

export type PendenciaAberta = {
  id: string;
  tipo: string;
  detalhe: string;
  criadoEm: string;
  pedidoNumero: string;
  pedidoDataVenda: string;
  lojaNome: string;
  skuExterno: string | null;
};

export async function listarPendenciasAbertas(): Promise<PendenciaAberta[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("pendencias")
    .select(
      "id, tipo, detalhe, criado_em, pedidos(numero_externo, data_venda, lojas(nome)), itens_pedido(sku_externo)",
    )
    .is("resolvida_em", null)
    .order("criado_em", { ascending: true });

  return (data ?? []).map((pendencia) => ({
    id: pendencia.id,
    tipo: pendencia.tipo,
    detalhe: pendencia.detalhe,
    criadoEm: pendencia.criado_em,
    pedidoNumero: pendencia.pedidos?.numero_externo ?? "",
    pedidoDataVenda: pendencia.pedidos?.data_venda ?? "",
    lojaNome: pendencia.pedidos?.lojas?.nome ?? "",
    skuExterno: pendencia.itens_pedido?.sku_externo ?? null,
  }));
}

export async function contarPendenciasAbertas(
  tipo: string,
): Promise<number> {
  const supabase = await criarClienteServidor();
  const { count } = await supabase
    .from("pendencias")
    .select("id", { count: "exact", head: true })
    .eq("tipo", tipo)
    .is("resolvida_em", null);
  return count ?? 0;
}
