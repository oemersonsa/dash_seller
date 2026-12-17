"use client";

import { useActionState } from "react";
import { Alerta, BotaoEnviar, CampoSelecao } from "@/components/formulario";
import {
  concluirDevolucao,
  type EstadoFormularioDevolucoes,
} from "../actions";

export function FormularioConcluir({
  devolucaoId,
  hoje,
}: {
  devolucaoId: string;
  hoje: string;
}) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioDevolucoes,
    FormData
  >(concluirDevolucao, null);

  return (
    <form
      action={enviar}
      noValidate
      className="flex flex-col gap-3 rounded-md border border-tinta/10 bg-fundo p-3"
    >
      <input type="hidden" name="devolucaoId" value={devolucaoId} />
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <div>
        <label
          htmlFor={`concluir-data-${devolucaoId}`}
          className="text-sm font-medium text-tinta"
        >
          Data de conclusão
        </label>
        <input
          id={`concluir-data-${devolucaoId}`}
          name="dataConclusao"
          type="date"
          required
          defaultValue={hoje}
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        />
      </div>
      <CampoSelecao
        id={`concluir-condicao-${devolucaoId}`}
        rotulo="Condição do produto"
        nome="condicao"
        opcoes={[
          { valor: "revendavel", rotulo: "Revendável" },
          { valor: "perda", rotulo: "Perda" },
        ]}
      />
      <BotaoEnviar
        rotulo="Concluir devolução"
        rotuloPendente="Concluindo..."
        pendente={pendente}
      />
    </form>
  );
}
