import { criarClienteAdmin } from "@/lib/supabase/admin";

// Grava no log de auditoria via service_role. Falha aqui nao derruba a
// operacao principal, mas fica registrada no log do servidor.
export async function registrarAuditoria(
  usuarioId: string,
  acao: string,
  entidade: string,
  antes: Record<string, string | boolean> | null,
  depois: Record<string, string | boolean> | null,
) {
  const admin = criarClienteAdmin();
  const { error } = await admin.from("auditoria").insert({
    usuario_id: usuarioId,
    acao,
    entidade,
    antes,
    depois,
  });
  if (error) {
    console.error("Erro ao registrar auditoria", {
      acao,
      entidade,
      mensagem: error.message,
    });
  }
}
