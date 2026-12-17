"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { buscarPerfilAtual, type PerfilAtual } from "./queries";
import {
  convidarSchema,
  definirAtivoSchema,
  definirPapelSchema,
} from "./schemas";

export type EstadoFormularioUsuarios = {
  erro?: string;
  mensagem?: string;
} | null;

async function verificarAdministrador(): Promise<PerfilAtual | null> {
  const atual = await buscarPerfilAtual();
  if (!atual?.ativo || atual.papel !== "admin") {
    return null;
  }
  return atual;
}

function primeiroErro(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? "Confira os dados e tente de novo.";
}

async function obterOrigem() {
  const cabecalhos = await headers();
  const protocolo = cabecalhos.get("x-forwarded-proto") ?? "http";
  const host = cabecalhos.get("host") ?? "localhost:3000";
  return `${protocolo}://${host}`;
}

async function registrarAuditoria(
  usuarioId: string,
  acao: string,
  antes: Record<string, string | boolean> | null,
  depois: Record<string, string | boolean> | null,
) {
  const admin = criarClienteAdmin();
  const { error } = await admin.from("auditoria").insert({
    usuario_id: usuarioId,
    acao,
    entidade: "perfis_usuario",
    antes,
    depois,
  });
  if (error) {
    console.error("Erro ao registrar auditoria", {
      acao,
      mensagem: error.message,
    });
  }
}

export async function convidar(
  _estadoAnterior: EstadoFormularioUsuarios,
  formData: FormData,
): Promise<EstadoFormularioUsuarios> {
  const admin = await verificarAdministrador();
  if (!admin) {
    return { erro: "Sem permissão: só administradores gerem usuários." };
  }

  const parsed = convidarSchema.safeParse({
    nome: formData.get("nome"),
    email: formData.get("email"),
    papel: formData.get("papel"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const clienteAdmin = criarClienteAdmin();
  const destino = `${await obterOrigem()}/auth/callback?next=/redefinir`;
  const { error } = await clienteAdmin.auth.admin.inviteUserByEmail(
    parsed.data.email,
    {
      redirectTo: destino,
      data: { nome: parsed.data.nome, papel: parsed.data.papel },
    },
  );
  if (error) {
    console.error("Erro ao convidar usuário", { mensagem: error.message });
    return {
      erro: "Não foi possível enviar o convite. Confira o e-mail e tente de novo.",
    };
  }

  await registrarAuditoria(admin.usuarioId, "convidar_usuario", null, {
    email: parsed.data.email,
    nome: parsed.data.nome,
    papel: parsed.data.papel,
  });
  revalidatePath("/usuarios");
  return {
    mensagem: `Convite enviado para ${parsed.data.email}. A pessoa define a senha ao aceitar.`,
  };
}

export async function definirPapel(
  _estadoAnterior: EstadoFormularioUsuarios,
  formData: FormData,
): Promise<EstadoFormularioUsuarios> {
  const admin = await verificarAdministrador();
  if (!admin) {
    return { erro: "Sem permissão: só administradores gerem usuários." };
  }

  const parsed = definirPapelSchema.safeParse({
    id: formData.get("id"),
    papel: formData.get("papel"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }
  if (parsed.data.id === admin.usuarioId) {
    return { erro: "Você não pode mudar o próprio papel." };
  }

  const clienteAdmin = criarClienteAdmin();
  const { data: antes } = await clienteAdmin
    .from("perfis_usuario")
    .select("papel, ativo")
    .eq("id", parsed.data.id)
    .single();

  const { error } = await clienteAdmin
    .from("perfis_usuario")
    .update({ papel: parsed.data.papel })
    .eq("id", parsed.data.id);
  if (error) {
    console.error("Erro ao mudar papel", { mensagem: error.message });
    return { erro: "Não foi possível mudar o papel. Tente de novo." };
  }

  await registrarAuditoria(
    admin.usuarioId,
    "definir_papel",
    antes,
    { papel: parsed.data.papel },
  );
  revalidatePath("/usuarios");
  return { mensagem: "Papel atualizado." };
}

export async function definirAtivo(
  _estadoAnterior: EstadoFormularioUsuarios,
  formData: FormData,
): Promise<EstadoFormularioUsuarios> {
  const admin = await verificarAdministrador();
  if (!admin) {
    return { erro: "Sem permissão: só administradores gerem usuários." };
  }

  const parsed = definirAtivoSchema.safeParse({
    id: formData.get("id"),
    ativo: formData.get("ativo"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }
  if (parsed.data.id === admin.usuarioId) {
    return { erro: "Você não pode mudar a própria situação." };
  }

  const clienteAdmin = criarClienteAdmin();
  const { data: antes } = await clienteAdmin
    .from("perfis_usuario")
    .select("papel, ativo")
    .eq("id", parsed.data.id)
    .single();

  const { error } = await clienteAdmin
    .from("perfis_usuario")
    .update({ ativo: parsed.data.ativo })
    .eq("id", parsed.data.id);
  if (error) {
    console.error("Erro ao mudar situação", { mensagem: error.message });
    return { erro: "Não foi possível mudar a situação. Tente de novo." };
  }

  await registrarAuditoria(
    admin.usuarioId,
    parsed.data.ativo ? "ativar_usuario" : "desativar_usuario",
    antes,
    { ativo: parsed.data.ativo },
  );
  revalidatePath("/usuarios");
  return {
    mensagem: parsed.data.ativo ? "Usuário ativado." : "Usuário desativado.",
  };
}
