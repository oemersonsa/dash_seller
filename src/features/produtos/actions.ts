"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel, type PerfilAtual } from "@/lib/auth/perfil";
import { registrarAuditoria } from "@/lib/auditoria";
import { criarClienteServidor } from "@/lib/supabase/server";
import {
  adicionarCustoSchema,
  adicionarImpostoSchema,
  alternarAtivoSchema,
  criarLojaSchema,
  criarPlataformaSchema,
  criarProdutoSchema,
  vincularSkuSchema,
} from "./schemas";

export type EstadoFormularioCatalogo = {
  erro?: string;
  mensagem?: string;
} | null;

type ErroSupabase = { code?: string; message: string };

function primeiroErro(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? "Confira os dados e tente de novo.";
}

async function verificarGestor(): Promise<PerfilAtual | null> {
  return exigirPapel("admin", "gerente");
}

function erroDeOperacao(error: ErroSupabase, jaExiste: string) {
  if (error.code === "23505") {
    return { erro: jaExiste };
  }
  console.error("Erro no catálogo", { mensagem: error.message });
  return { erro: "Não foi possível salvar. Tente de novo." };
}

export async function criarPlataforma(
  _estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
): Promise<EstadoFormularioCatalogo> {
  const gestor = await verificarGestor();
  if (!gestor) {
    return { erro: "Sem permissão: só admin e gerente editam o catálogo." };
  }

  const parsed = criarPlataformaSchema.safeParse({
    nome: formData.get("nome"),
    slug: formData.get("slug"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("plataformas")
    .insert({ nome: parsed.data.nome, slug: parsed.data.slug })
    .select("id")
    .single();
  if (error) {
    return erroDeOperacao(error, "Já existe uma plataforma com este slug.");
  }

  await registrarAuditoria(
    gestor.usuarioId,
    "criar_plataforma",
    "plataformas",
    null,
    { id: data.id, nome: parsed.data.nome, slug: parsed.data.slug },
  );
  revalidatePath("/produtos");
  return { mensagem: "Plataforma criada." };
}

export async function criarLoja(
  _estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
): Promise<EstadoFormularioCatalogo> {
  const gestor = await verificarGestor();
  if (!gestor) {
    return { erro: "Sem permissão: só admin e gerente editam o catálogo." };
  }

  const parsed = criarLojaSchema.safeParse({
    plataformaId: formData.get("plataformaId"),
    nome: formData.get("nome"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("lojas")
    .insert({
      plataforma_id: parsed.data.plataformaId,
      nome: parsed.data.nome,
    })
    .select("id")
    .single();
  if (error) {
    return erroDeOperacao(error, "Esta loja já existe nesta plataforma.");
  }

  await registrarAuditoria(gestor.usuarioId, "criar_loja", "lojas", null, {
    id: data.id,
    nome: parsed.data.nome,
    plataforma_id: parsed.data.plataformaId,
  });
  revalidatePath("/produtos");
  return { mensagem: "Loja criada." };
}

export async function alternarLoja(
  _estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
): Promise<EstadoFormularioCatalogo> {
  const gestor = await verificarGestor();
  if (!gestor) {
    return { erro: "Sem permissão: só admin e gerente editam o catálogo." };
  }

  const parsed = alternarAtivoSchema.safeParse({
    id: formData.get("id"),
    ativo: formData.get("ativo"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("lojas")
    .update({ ativa: parsed.data.ativo })
    .eq("id", parsed.data.id);
  if (error) {
    return erroDeOperacao(error, "Não foi possível salvar. Tente de novo.");
  }

  await registrarAuditoria(
    gestor.usuarioId,
    parsed.data.ativo ? "ativar_loja" : "desativar_loja",
    "lojas",
    { id: parsed.data.id },
    { ativo: String(parsed.data.ativo) },
  );
  revalidatePath("/produtos");
  return { mensagem: parsed.data.ativo ? "Loja ativada." : "Loja desativada." };
}

export async function criarProduto(
  _estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
): Promise<EstadoFormularioCatalogo> {
  const gestor = await verificarGestor();
  if (!gestor) {
    return { erro: "Sem permissão: só admin e gerente editam o catálogo." };
  }

  const parsed = criarProdutoSchema.safeParse({
    skuInterno: formData.get("skuInterno"),
    nome: formData.get("nome"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("produtos")
    .insert({ sku_interno: parsed.data.skuInterno, nome: parsed.data.nome })
    .select("id")
    .single();
  if (error) {
    return erroDeOperacao(error, "Já existe um produto com este SKU interno.");
  }

  await registrarAuditoria(gestor.usuarioId, "criar_produto", "produtos", null, {
    id: data.id,
    sku_interno: parsed.data.skuInterno,
    nome: parsed.data.nome,
  });
  revalidatePath("/produtos");
  return { mensagem: "Produto criado." };
}

export async function alternarProduto(
  _estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
): Promise<EstadoFormularioCatalogo> {
  const gestor = await verificarGestor();
  if (!gestor) {
    return { erro: "Sem permissão: só admin e gerente editam o catálogo." };
  }

  const parsed = alternarAtivoSchema.safeParse({
    id: formData.get("id"),
    ativo: formData.get("ativo"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("produtos")
    .update({ ativo: parsed.data.ativo })
    .eq("id", parsed.data.id);
  if (error) {
    return erroDeOperacao(error, "Não foi possível salvar. Tente de novo.");
  }

  await registrarAuditoria(
    gestor.usuarioId,
    parsed.data.ativo ? "ativar_produto" : "desativar_produto",
    "produtos",
    { id: parsed.data.id },
    { ativo: String(parsed.data.ativo) },
  );
  revalidatePath("/produtos");
  return {
    mensagem: parsed.data.ativo ? "Produto ativado." : "Produto desativado.",
  };
}

export async function vincularSku(
  _estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
): Promise<EstadoFormularioCatalogo> {
  const gestor = await verificarGestor();
  if (!gestor) {
    return { erro: "Sem permissão: só admin e gerente editam o catálogo." };
  }

  const parsed = vincularSkuSchema.safeParse({
    lojaId: formData.get("lojaId"),
    skuExterno: formData.get("skuExterno"),
    produtoId: formData.get("produtoId"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("skus_plataforma").insert({
    loja_id: parsed.data.lojaId,
    sku_externo: parsed.data.skuExterno,
    produto_id: parsed.data.produtoId,
  });
  if (error) {
    return erroDeOperacao(
      error,
      "Este SKU externo já está vinculado nesta loja.",
    );
  }

  await registrarAuditoria(gestor.usuarioId, "vincular_sku", "skus_plataforma", null, {
    loja_id: parsed.data.lojaId,
    sku_externo: parsed.data.skuExterno,
    produto_id: parsed.data.produtoId,
  });
  revalidatePath("/produtos");
  return { mensagem: "SKU vinculado." };
}

export async function adicionarCusto(
  _estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
): Promise<EstadoFormularioCatalogo> {
  const gestor = await verificarGestor();
  if (!gestor) {
    return { erro: "Sem permissão: só admin e gerente editam custos." };
  }

  const parsed = adicionarCustoSchema.safeParse({
    produtoId: formData.get("produtoId"),
    custo: formData.get("custo"),
    embalagem: formData.get("embalagem"),
    vigenteDesde: formData.get("vigenteDesde"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("custos_produto").insert({
    produto_id: parsed.data.produtoId,
    custo: parsed.data.custo,
    embalagem: parsed.data.embalagem,
    vigente_desde: parsed.data.vigenteDesde,
  });
  if (error) {
    return erroDeOperacao(
      error,
      "Já existe custo para este produto a partir desta data. Use outra vigência.",
    );
  }

  await registrarAuditoria(gestor.usuarioId, "adicionar_custo", "custos_produto", null, {
    produto_id: parsed.data.produtoId,
    custo: String(parsed.data.custo),
    embalagem: String(parsed.data.embalagem),
    vigente_desde: parsed.data.vigenteDesde,
  });
  revalidatePath("/produtos");
  return { mensagem: "Custo adicionado." };
}

export async function adicionarImposto(
  _estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
): Promise<EstadoFormularioCatalogo> {
  const gestor = await verificarGestor();
  if (!gestor) {
    return { erro: "Sem permissão: só admin e gerente editam impostos." };
  }

  const parsed = adicionarImpostoSchema.safeParse({
    aliquotaBps: formData.get("aliquota"),
    vigenteDesde: formData.get("vigenteDesde"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("impostos").insert({
    aliquota_bps: parsed.data.aliquotaBps,
    vigente_desde: parsed.data.vigenteDesde,
  });
  if (error) {
    return erroDeOperacao(
      error,
      "Já existe alíquota a partir desta data. Use outra vigência.",
    );
  }

  await registrarAuditoria(gestor.usuarioId, "adicionar_imposto", "impostos", null, {
    aliquota_bps: String(parsed.data.aliquotaBps),
    vigente_desde: parsed.data.vigenteDesde,
  });
  revalidatePath("/produtos");
  return { mensagem: "Alíquota adicionada." };
}
