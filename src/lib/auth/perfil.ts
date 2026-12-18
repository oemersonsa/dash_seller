import { cache } from "react";
import type { PapelUsuario } from "@/domain/papeis";
import { criarClienteServidor } from "@/lib/supabase/server";

export type PerfilAtual = {
  usuarioId: string;
  email: string;
  papel: PapelUsuario;
  ativo: boolean;
};

// cache() do React: uma busca por request, compartilhada entre
// layout e pagina (sem repetir getUser + select do perfil).
export const buscarPerfilAtual = cache(
  async (): Promise<PerfilAtual | null> => {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
    error: erroUsuario,
  } = await supabase.auth.getUser();
  if (erroUsuario) {
    console.error("[perfil] getUser falhou", {
      mensagem: erroUsuario.message,
    });
  }
  if (!user) {
    return null;
  }

  const { data, error: erroPerfil } = await supabase
    .from("perfis_usuario")
    .select("papel, ativo")
    .eq("id", user.id)
    .single();
  if (erroPerfil) {
    console.error("[perfil] select do perfil falhou", {
      codigo: erroPerfil.code,
      mensagem: erroPerfil.message,
      usuarioIdPrefixo: user.id.slice(0, 8),
    });
  }
  if (!data) {
    if (!erroPerfil) {
      console.error("[perfil] nenhuma linha visivel (RLS?)", {
        usuarioIdPrefixo: user.id.slice(0, 8),
      });
    }
    return null;
  }

    return {
      usuarioId: user.id,
      email: user.email ?? "",
      papel: data.papel as PapelUsuario,
      ativo: data.ativo,
    };
  },
);

// Retorna o perfil somente se a sessao estiver ativa num dos papeis dados.
export async function exigirPapel(
  ...papeis: PapelUsuario[]
): Promise<PerfilAtual | null> {
  const atual = await buscarPerfilAtual();
  if (!atual?.ativo || !papeis.includes(atual.papel)) {
    return null;
  }
  return atual;
}
