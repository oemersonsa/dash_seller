"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/auth/perfil";
import { registrarAuditoria } from "@/lib/auditoria";
import { criarClienteServidor } from "@/lib/supabase/server";
import { definirMetaSchema } from "./schemas";

export type EstadoFormularioMeta = {
  erro?: string;
  mensagem?: string;
} | null;

export async function definirMeta(
  _estadoAnterior: EstadoFormularioMeta,
  formData: FormData,
): Promise<EstadoFormularioMeta> {
  const solicitante = await exigirPapel("admin", "gerente");
  if (!solicitante) {
    return { erro: "Sem permissão: só admin e gerente definem metas." };
  }

  const parsed = definirMetaSchema.safeParse({
    mes: formData.get("mes"),
    plataformaId: formData.get("plataformaId"),
    faturamento: formData.get("faturamento"),
    margem: formData.get("margem"),
  });
  if (!parsed.success) {
    return {
      erro:
        parsed.error.issues[0]?.message ??
        "Confira os dados e tente de novo.",
    };
  }

  const { mes, plataformaId, faturamento, margem } = parsed.data;
  const supabase = await criarClienteServidor();

  const consultaExistente = supabase
    .from("metas")
    .select("id")
    .eq("mes", mes);
  const { data: existente } = plataformaId
    ? await consultaExistente.eq("plataforma_id", plataformaId).single()
    : await consultaExistente.is("plataforma_id", null).single();

  const valores = { faturamento, margem };
  const operacao = existente
    ? await supabase
        .from("metas")
        .update(valores)
        .eq("id", existente.id)
        .select("id")
        .single()
    : await supabase
        .from("metas")
        .insert({ mes, plataforma_id: plataformaId, ...valores })
        .select("id")
        .single();

  if (operacao.error) {
    console.error("Erro ao definir meta", {
      mensagem: operacao.error.message,
    });
    return { erro: "Não foi possível salvar a meta. Tente de novo." };
  }

  await registrarAuditoria(
    solicitante.usuarioId,
    existente ? "atualizar_meta" : "criar_meta",
    "metas",
    null,
    {
      id: operacao.data.id,
      mes,
      plataforma_id: plataformaId ?? "",
      faturamento: String(faturamento),
      margem: margem === null ? "" : String(margem),
    },
  );
  revalidatePath("/metas");
  revalidatePath("/painel");
  return { mensagem: "Meta salva." };
}
