"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/auth/perfil";
import { registrarAuditoria } from "@/lib/auditoria";
import { criarClienteServidor } from "@/lib/supabase/server";
import { resolverPendenciaSchema } from "./schemas";

export type ResultadoAcao<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: string };

export async function resolverPendencia(
  entrada: unknown,
): Promise<ResultadoAcao<{ tipo: string }>> {
  const solicitante = await exigirPapel("admin", "gerente", "operador");
  if (!solicitante) {
    return {
      ok: false,
      erro: "Sem permissão: seu perfil não resolve pendências.",
    };
  }

  const parsed = resolverPendenciaSchema.safeParse(entrada);
  if (!parsed.success) {
    return { ok: false, erro: "Pendência ou decisão inválida." };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("resolver_pendencia", {
    p_pendencia_id: parsed.data.pendenciaId,
    p_decisao: parsed.data.decisao ?? undefined,
  });
  if (error) {
    console.error("Erro ao resolver pendência", { mensagem: error.message });
    // As mensagens da funcao SQL sao escritas para a pessoa usuaria.
    return {
      ok: false,
      erro:
        error.message.length <= 300
          ? error.message
          : "Não foi possível resolver a pendência. Tente de novo.",
    };
  }

  const retorno = data as unknown as Record<string, unknown>;
  const tipo = typeof retorno["tipo"] === "string" ? retorno["tipo"] : "";

  await registrarAuditoria(
    solicitante.usuarioId,
    "resolver_pendencia",
    "pendencias",
    null,
    {
      pendencia_id: parsed.data.pendenciaId,
      tipo,
      decisao: parsed.data.decisao ?? "",
    },
  );
  revalidatePath("/pendencias");
  revalidatePath("/produtos");
  revalidatePath("/pedidos");
  return { ok: true, dados: { tipo } };
}
