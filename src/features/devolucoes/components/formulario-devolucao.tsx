"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Alerta, BotaoEnviar, Campo } from "@/components/formulario";
import {
  registrarDevolucao,
  type EstadoFormularioDevolucoes,
} from "../actions";
import type { OpcaoPedido } from "../queries";

export function FormularioDevolucao({
  opcoes,
  hoje,
}: {
  opcoes: OpcaoPedido[];
  hoje: string;
}) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioDevolucoes,
    FormData
  >(registrarDevolucao, null);
  const [pedidoId, setPedidoId] = useState(opcoes[0]?.id ?? "");
  const itensDoPedido =
    opcoes.find((opcao) => opcao.id === pedidoId)?.itens ?? [];

  return (
    <form
      action={enviar}
      noValidate
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h3 className="font-semibold text-tinta">Registrar devolução</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <div>
        <label
          htmlFor="devolucao-pedido"
          className="text-sm font-medium text-tinta"
        >
          Pedido
        </label>
        <select
          id="devolucao-pedido"
          name="pedidoId"
          required
          value={pedidoId}
          onChange={(evento) => setPedidoId(evento.target.value)}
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
          htmlFor="devolucao-item"
          className="text-sm font-medium text-tinta"
        >
          Item
        </label>
        <select
          id="devolucao-item"
          name="itemId"
          required
          defaultValue=""
          key={pedidoId}
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        >
          <option value="" disabled>
            Selecione o item
          </option>
          {itensDoPedido.map((item) => (
            <option key={item.id} value={item.id}>
              {item.skuExterno} · {item.quantidade} un.
            </option>
          ))}
        </select>
      </div>
      <Campo
        id="devolucao-quantidade"
        rotulo="Quantidade"
        nome="quantidade"
        tipo="number"
        completar="off"
      />
      <div>
        <label
          htmlFor="devolucao-data"
          className="text-sm font-medium text-tinta"
        >
          Data de abertura
        </label>
        <input
          id="devolucao-data"
          name="dataAbertura"
          type="date"
          required
          defaultValue={hoje}
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        />
      </div>
      <Campo
        id="devolucao-motivo"
        rotulo="Motivo"
        nome="motivo"
        tipo="text"
        completar="off"
      />
      <BotaoEnviar
        rotulo="Registrar devolução"
        rotuloPendente="Registrando..."
        pendente={pendente}
      />
    </form>
  );
}
