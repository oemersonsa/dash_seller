import type { PapelUsuario } from "@/domain/papeis";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export { buscarPerfilAtual } from "@/lib/auth/perfil";
export type { PerfilAtual } from "@/lib/auth/perfil";

export type UsuarioListado = {
  id: string;
  nome: string;
  email: string;
  papel: PapelUsuario;
  ativo: boolean;
};

export async function listarUsuarios(): Promise<UsuarioListado[]> {
  const admin = criarClienteAdmin();
  const [listaAuth, perfis] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from("perfis_usuario").select("id, nome, papel, ativo"),
  ]);

  if (listaAuth.error || perfis.error) {
    console.error("Erro ao listar usuários", {
      auth: listaAuth.error?.message,
      perfis: perfis.error?.message,
    });
    throw new Error("Não foi possível carregar os usuários.");
  }

  const emailPorId = new Map(
    listaAuth.data.users.map((usuario) => [
      usuario.id,
      usuario.email ?? "",
    ]),
  );

  return (perfis.data ?? [])
    .map((perfil) => ({
      id: perfil.id,
      nome: perfil.nome,
      email: emailPorId.get(perfil.id) ?? "",
      papel: perfil.papel as PapelUsuario,
      ativo: perfil.ativo,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
