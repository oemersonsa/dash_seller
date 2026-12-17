"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { entrarSchema, recuperarSchema, redefinirSchema } from "./schemas";

export type EstadoFormulario = { erro?: string; mensagem?: string } | null;

function caminhoSeguro(valor: string | null | undefined) {
  if (!valor || !valor.startsWith("/") || valor.startsWith("//")) {
    return "/painel";
  }
  return valor;
}

async function obterOrigem() {
  const cabecalhos = await headers();
  const protocolo = cabecalhos.get("x-forwarded-proto") ?? "http";
  const host = cabecalhos.get("host") ?? "localhost:3000";
  return `${protocolo}://${host}`;
}

function primeiroErro(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? "Confira os dados e tente de novo.";
}

export async function entrar(
  _estadoAnterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const parsed = entrarSchema.safeParse({
    email: formData.get("email"),
    senha: formData.get("senha"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.senha,
  });
  if (error) {
    return { erro: "E-mail ou senha inválidos. Confira e tente de novo." };
  }

  const proximo = formData.get("next");
  redirect(caminhoSeguro(typeof proximo === "string" ? proximo : null));
}

export async function solicitarRecuperacao(
  _estadoAnterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const parsed = recuperarSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const destino = `${await obterOrigem()}/auth/callback?next=/redefinir`;
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: destino,
  });

  // Mensagem genérica: não revelar se o e-mail está cadastrado.
  return {
    mensagem:
      "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.",
  };
}

export async function redefinirSenha(
  _estadoAnterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { erro: "O link de recuperação expirou. Solicite um novo link." };
  }

  const parsed = redefinirSchema.safeParse({
    senha: formData.get("senha"),
    confirmarSenha: formData.get("confirmarSenha"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.senha,
  });
  if (error) {
    return {
      erro: "Não foi possível redefinir a senha. Solicite um novo link e tente de novo.",
    };
  }

  redirect("/painel");
}
