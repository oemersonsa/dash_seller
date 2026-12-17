"use client";

import { useActionState } from "react";
import { Alerta, BotaoEnviar, Campo } from "@/components/formulario";
import { adicionarImposto, type EstadoFormularioCatalogo } from "../actions";

export function FormularioImposto({ hoje }: { hoje: string }) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioCatalogo,
    FormData
  >(adicionarImposto, null);

  return (
    <form
      action={enviar}
      noValidate
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h3 className="font-semibold text-tinta">Nova alíquota (vigência)</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <Campo
        id="imposto-aliquota"
        rotulo="Alíquota (%)"
        nome="aliquota"
        tipo="text"
        completar="off"
      />
      <div>
        <label
          htmlFor="imposto-vigencia"
          className="text-sm font-medium text-tinta"
        >
          Válida desde
        </label>
        <input
          id="imposto-vigencia"
          name="vigenteDesde"
          type="date"
          required
          defaultValue={hoje}
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        />
      </div>
      <BotaoEnviar
        rotulo="Adicionar alíquota"
        rotuloPendente="Adicionando..."
        pendente={pendente}
      />
    </form>
  );
}
