"use client";

import { useActionState } from "react";
import { Alerta, BotaoEnviar, Campo } from "@/components/formulario";
import { convidar, type EstadoFormularioUsuarios } from "../actions";
import { papeisUsuario, rotulosPapel } from "../schemas";

export function FormularioConvite() {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioUsuarios,
    FormData
  >(convidar, null);

  return (
    <form
      action={enviar}
      noValidate
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h2 className="font-semibold text-tinta">Convidar pessoa</h2>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <Campo
        id="convite-nome"
        rotulo="Nome"
        nome="nome"
        tipo="text"
        completar="name"
      />
      <Campo
        id="convite-email"
        rotulo="E-mail"
        nome="email"
        tipo="email"
        completar="email"
      />
      <div>
        <label htmlFor="convite-papel" className="text-sm font-medium text-tinta">
          Papel
        </label>
        <select
          id="convite-papel"
          name="papel"
          required
          defaultValue="operador"
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        >
          {papeisUsuario.map((papel) => (
            <option key={papel} value={papel}>
              {rotulosPapel[papel]}
            </option>
          ))}
        </select>
      </div>
      <BotaoEnviar
        rotulo="Enviar convite"
        rotuloPendente="Enviando..."
        pendente={pendente}
      />
    </form>
  );
}
