"use client";

import { useActionState, useState } from "react";
import { Alerta, Campo } from "@/components/formulario";
import {
  registrarCancelamento,
  type EstadoFormularioDevolucoes,
} from "../actions";
import type { OpcaoPedido } from "../queries";

export function FormularioCancelamento({
  opcoes,
  hoje,
}: {
  opcoes: OpcaoPedido[];
  hoje: string;
}) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioDevolucoes,
    FormData
  >(registrarCancelamento, null);
  const [confirmando, setConfirmando] = useState(false);

  return (
    <form
      action={(formData) => {
        enviar(formData);
        setConfirmando(false);
      }}
      noValidate
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h3 className="font-semibold text-tinta">Cancelar pedido</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <div>
        <label
          htmlFor="cancelamento-pedido"
          className="text-sm font-medium text-tinta"
        >
          Pedido
        </label>
        <select
          id="cancelamento-pedido"
          name="pedidoId"
          required
          defaultValue=""
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        >
          <option value="" disabled>
            Selecione o pedido
          </option>
          {opcoes.map((opcao) => (
            <option key={opcao.id} value={opcao.id}>
              {opcao.numero} · {opcao.status}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor="cancelamento-data"
          className="text-sm font-medium text-tinta"
        >
          Data
        </label>
        <input
          id="cancelamento-data"
          name="data"
          type="date"
          required
          defaultValue={hoje}
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        />
      </div>
      <Campo
        id="cancelamento-motivo"
        rotulo="Motivo"
        nome="motivo"
        tipo="text"
        completar="off"
      />
      {confirmando ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-negativo">
            Cancelar marca o pedido como cancelado e zera o imposto da
            margem. Confirmar?
          </p>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pendente}
              className="flex min-h-11 flex-1 items-center justify-center rounded-md bg-negativo px-4 font-semibold text-superficie hover:opacity-90 disabled:opacity-60"
            >
              {pendente ? "Cancelando..." : "Cancelar pedido mesmo"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmando(false)}
              className="flex min-h-11 items-center justify-center rounded-md border border-tinta/20 bg-superficie px-4 font-medium text-tinta hover:bg-fundo"
            >
              Voltar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmando(true)}
          className="flex min-h-11 w-full items-center justify-center rounded-md border border-negativo px-4 font-semibold text-negativo hover:bg-fundo"
        >
          Cancelar pedido…
        </button>
      )}
    </form>
  );
}
