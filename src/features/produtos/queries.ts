import type { Database } from "@/lib/supabase/database.types";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Plataforma = Database["public"]["Tables"]["plataformas"]["Row"];
export type Loja = Database["public"]["Tables"]["lojas"]["Row"];
export type Produto = Database["public"]["Tables"]["produtos"]["Row"];
export type CustoProduto =
  Database["public"]["Tables"]["custos_produto"]["Row"];
export type Imposto = Database["public"]["Tables"]["impostos"]["Row"];

export type LojaListada = Loja & { plataformaNome: string };
export type SkuListado = {
  id: string;
  skuExterno: string;
  lojaNome: string;
  produtoNome: string;
  skuInterno: string;
};

export async function listarPlataformas(): Promise<Plataforma[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("plataformas")
    .select("id, nome, slug, criado_em, atualizado_em")
    .order("nome");
  return data ?? [];
}

export async function listarLojas(): Promise<LojaListada[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("lojas")
    .select(
      "id, nome, ativa, plataforma_id, criado_em, atualizado_em, plataformas(nome)",
    )
    .order("nome");
  return (data ?? []).map((loja) => ({
    id: loja.id,
    nome: loja.nome,
    ativa: loja.ativa,
    plataforma_id: loja.plataforma_id,
    criado_em: loja.criado_em,
    atualizado_em: loja.atualizado_em,
    plataformaNome: loja.plataformas?.nome ?? "",
  }));
}

export async function listarProdutos(): Promise<Produto[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("produtos")
    .select("id, sku_interno, nome, ativo, criado_em, atualizado_em")
    .order("nome");
  return data ?? [];
}

export async function listarSkus(): Promise<SkuListado[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("skus_plataforma")
    .select(
      "id, sku_externo, lojas(nome), produtos(nome, sku_interno)",
    )
    .order("sku_externo");
  return (data ?? []).map((sku) => ({
    id: sku.id,
    skuExterno: sku.sku_externo,
    lojaNome: sku.lojas?.nome ?? "",
    produtoNome: sku.produtos?.nome ?? "",
    skuInterno: sku.produtos?.sku_interno ?? "",
  }));
}

export async function listarCustos(): Promise<CustoProduto[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("custos_produto")
    .select("id, produto_id, custo, embalagem, vigente_desde, criado_em, atualizado_em")
    .order("vigente_desde", { ascending: false });
  return data ?? [];
}

export async function listarImpostos(): Promise<Imposto[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("impostos")
    .select("id, aliquota_bps, vigente_desde, criado_em, atualizado_em")
    .order("vigente_desde", { ascending: false });
  return data ?? [];
}
