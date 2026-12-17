import type { PapelUsuario } from "@/domain/papeis";
import { criarClienteServidor } from "@/lib/supabase/server";

export type PerfilAtual = {
  usuarioId: string;
  papel: PapelUsuario;
  ativo: boolean;
};

export async function buscarPerfilAtual(): Promise<PerfilAtual | null> {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  const { data } = await supabase
    .from("perfis_usuario")
    .select("papel, ativo")
    .eq("id", user.id)
    .single();
  if (!data) {
    return null;
  }

  return {
    usuarioId: user.id,
    papel: data.papel as PapelUsuario,
    ativo: data.ativo,
  };
}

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
