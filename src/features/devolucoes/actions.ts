"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/auth/perfil";
import { registrarAuditoria } from "@/lib/auditoria";
import { criarClienteServidor } from "@/lib/supabase/server";
import {
  concluirDevolucaoSchema,
  registrarCancelamentoSchema,
  registrarDevolucaoSchema,
} from "./schemas";

export type EstadoFormularioDevolucoes = {
  erro?: string;
  mensagem?: string;
} | null;

function primeiroErro(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? "Confira os dados e tente de novo.";
}

function erroDoBanco(
  error: { message: string },
  contexto: string,
): { erro: string } {
  console.error(contexto, { mensagem: error.message });
  // Mensagens da funcao SQL sao escritas para a pessoa usuaria.
  return {
    erro:
      error.message.length <= 300
        ? error.message
        : "Não foi possível salvar. Tente de novo.",
  };
}

export async function registrarDevolucao(
  _estadoAnterior: EstadoFormularioDevolucoes,
  formData: FormData,
): Promise<EstadoFormularioDevolucoes> {
  const solicitante = await exigirPapel("admin", "gerente", "operador");
  if (!solicitante) {
    return { erro: "Sem permissão: seu perfil não registra devoluções." };
  }

  const parsed = registrarDevolucaoSchema.safeParse({
    pedidoId: formData.get("pedidoId"),
    itemId: formData.get("itemId"),
    quantidade: formData.get("quantidade"),
    dataAbertura: formData.get("dataAbertura"),
    motivo: formData.get("motivo"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("registrar_devolucao", {
    p_pedido_id: parsed.data.pedidoId,
    p_item_id: parsed.data.itemId,
    p_quantidade: parsed.data.quantidade,
    p_data_abertura: parsed.data.dataAbertura,
    p_motivo: parsed.data.motivo,
  });
  if (error) {
    return erroDoBanco(error, "Erro ao registrar devolução");
  }

  const retorno = data as unknown as Record<string, unknown>;
  await registrarAuditoria(
    solicitante.usuarioId,
    "registrar_devolucao",
    "devolucoes",
    null,
    {
      devolucao_id: String(retorno["devolucao_id"] ?? ""),
      pedido_id: parsed.data.pedidoId,
      item_id: parsed.data.itemId,
      quantidade: String(parsed.data.quantidade),
    },
  );
  revalidatePath("/devolucoes");
  revalidatePath("/pedidos");
  return { mensagem: "Devolução registrada." };
}

export async function concluirDevolucao(
  _estadoAnterior: EstadoFormularioDevolucoes,
  formData: FormData,
): Promise<EstadoFormularioDevolucoes> {
  const solicitante = await exigirPapel("admin", "gerente", "operador");
  if (!solicitante) {
    return { erro: "Sem permissão: seu perfil não conclui devoluções." };
  }

  const parsed = concluirDevolucaoSchema.safeParse({
    devolucaoId: formData.get("devolucaoId"),
    dataConclusao: formData.get("dataConclusao"),
    condicao: formData.get("condicao"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("concluir_devolucao", {
    p_devolucao_id: parsed.data.devolucaoId,
    p_data_conclusao: parsed.data.dataConclusao,
    p_condicao: parsed.data.condicao,
  });
  if (error) {
    return erroDoBanco(error, "Erro ao concluir devolução");
  }

  await registrarAuditoria(
    solicitante.usuarioId,
    "concluir_devolucao",
    "devolucoes",
    null,
    {
      devolucao_id: parsed.data.devolucaoId,
      condicao: parsed.data.condicao,
      data_conclusao: parsed.data.dataConclusao,
    },
  );
  revalidatePath("/devolucoes");
  revalidatePath("/pedidos");
  return { mensagem: "Devolução concluída." };
}

export async function registrarCancelamento(
  _estadoAnterior: EstadoFormularioDevolucoes,
  formData: FormData,
): Promise<EstadoFormularioDevolucoes> {
  const solicitante = await exigirPapel("admin", "gerente", "operador");
  if (!solicitante) {
    return { erro: "Sem permissão: seu perfil não cancela pedidos." };
  }

  const parsed = registrarCancelamentoSchema.safeParse({
    pedidoId: formData.get("pedidoId"),
    data: formData.get("data"),
    motivo: formData.get("motivo"),
  });
  if (!parsed.success) {
    return { erro: primeiroErro(parsed.error) };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("registrar_cancelamento", {
    p_pedido_id: parsed.data.pedidoId,
    p_data: parsed.data.data,
    p_motivo: parsed.data.motivo,
  });
  if (error) {
    return erroDoBanco(error, "Erro ao cancelar pedido");
  }

  const retorno = data as unknown as Record<string, unknown>;
  await registrarAuditoria(
    solicitante.usuarioId,
    "registrar_cancelamento",
    "cancelamentos",
    null,
    {
      cancelamento_id: String(retorno["cancelamento_id"] ?? ""),
      pedido_id: parsed.data.pedidoId,
    },
  );
  revalidatePath("/devolucoes");
  revalidatePath("/pedidos");
  return { mensagem: "Pedido cancelado." };
}
