"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/auth/perfil";
import { registrarAuditoria } from "@/lib/auditoria";
import { criarClienteServidor } from "@/lib/supabase/server";
import { acaoFechamentoSchema } from "./schemas";

export type EstadoFormularioFechamento = {
  erro?: string;
  mensagem?: string;
} | null;

function erroDoBanco(
  error: { message: string },
  contexto: string,
): { erro: string } {
  console.error(contexto, { mensagem: error.message });
  return {
    erro:
      error.message.length <= 300
        ? error.message
        : "Não foi possível concluir. Tente de novo.",
  };
}

export async function fecharMes(
  _estadoAnterior: EstadoFormularioFechamento,
  formData: FormData,
): Promise<EstadoFormularioFechamento> {
  const solicitante = await exigirPapel("admin", "gerente");
  if (!solicitante) {
    return { erro: "Sem permissão: só admin e gerente fecham o mês." };
  }

  const parsed = acaoFechamentoSchema.safeParse({
    mes: formData.get("mes"),
    plataformaId: formData.get("plataformaId"),
  });
  if (!parsed.success) {
    return {
      erro:
        parsed.error.issues[0]?.message ??
        "Confira os dados e tente de novo.",
    };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("fechar_mes", {
    p_mes: parsed.data.mes,
    p_plataforma_id: parsed.data.plataformaId ?? undefined,
  });
  if (error) {
    return erroDoBanco(error, "Erro ao fechar mês");
  }

  const retorno = data as unknown as Record<string, unknown>;
  await registrarAuditoria(
    solicitante.usuarioId,
    "fechar_mes",
    "fechamentos",
    null,
    {
      fechamento_id: String(retorno["fechamento_id"] ?? ""),
      mes: parsed.data.mes,
      plataforma_id: parsed.data.plataformaId ?? "",
    },
  );
  revalidatePath("/relatorios");
  return { mensagem: "Mês fechado: a foto dos números foi guardada." };
}

export async function reabrirMes(
  _estadoAnterior: EstadoFormularioFechamento,
  formData: FormData,
): Promise<EstadoFormularioFechamento> {
  const solicitante = await exigirPapel("admin", "gerente");
  if (!solicitante) {
    return { erro: "Sem permissão: só admin e gerente reabrem o mês." };
  }

  const parsed = acaoFechamentoSchema.safeParse({
    mes: formData.get("mes"),
    plataformaId: formData.get("plataformaId"),
  });
  if (!parsed.success) {
    return {
      erro:
        parsed.error.issues[0]?.message ??
        "Confira os dados e tente de novo.",
    };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("reabrir_mes", {
    p_mes: parsed.data.mes,
    p_plataforma_id: parsed.data.plataformaId ?? undefined,
  });
  if (error) {
    return erroDoBanco(error, "Erro ao reabrir mês");
  }

  await registrarAuditoria(
    solicitante.usuarioId,
    "reabrir_mes",
    "fechamentos",
    { mes: parsed.data.mes, plataforma_id: parsed.data.plataformaId ?? "" },
    null,
  );
  revalidatePath("/relatorios");
  return { mensagem: "Mês reaberto." };
}
