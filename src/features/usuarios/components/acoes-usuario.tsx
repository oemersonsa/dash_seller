"use client";

import { useActionState } from "react";
import { definirAtivo, definirPapel, type EstadoFormularioUsuarios } from "../actions";
import type { UsuarioListado } from "../queries";
import { papeisUsuario, rotulosPapel } from "../schemas";

function Mensagem({ estado }: { estado: EstadoFormularioUsuarios }) {
  if (estado?.erro) {
    return (
      <p role="alert" className="text-sm text-negativo">
        {estado.erro}
      </p>
    );
  }
  if (estado?.mensagem) {
    return (
      <p role="status" className="text-sm text-positivo">
        {estado.mensagem}
      </p>
    );
  }
  return null;
}

export function AcoesUsuario({
  usuario,
  ehProprio,
}: {
  usuario: UsuarioListado;
  ehProprio: boolean;
}) {
  const [estadoPapel, enviarPapel, pendentePapel] = useActionState<
    EstadoFormularioUsuarios,
    FormData
  >(definirPapel, null);
  const [estadoAtivo, enviarAtivo, pendenteAtivo] = useActionState<
    EstadoFormularioUsuarios,
    FormData
  >(definirAtivo, null);

  return (
    <div className="flex flex-col gap-2">
      <form action={enviarPapel} className="flex items-center gap-2">
        <input type="hidden" name="id" value={usuario.id} />
        <label htmlFor={`papel-${usuario.id}`} className="sr-only">
          Papel de {usuario.nome}
        </label>
        <select
          id={`papel-${usuario.id}`}
          name="papel"
          defaultValue={usuario.papel}
          disabled={ehProprio}
          className="flex min-h-11 rounded-md border border-tinta/20 bg-superficie px-2 text-tinta disabled:opacity-60"
        >
          {papeisUsuario.map((papel) => (
            <option key={papel} value={papel}>
              {rotulosPapel[papel]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={ehProprio || pendentePapel}
          className="flex min-h-11 items-center rounded-md border border-tinta/20 bg-superficie px-3 font-medium text-tinta hover:bg-fundo disabled:opacity-60"
        >
          Salvar papel
        </button>
      </form>
      <Mensagem estado={estadoPapel} />

      <form action={enviarAtivo} className="flex items-center gap-2">
        <input type="hidden" name="id" value={usuario.id} />
        <input
          type="hidden"
          name="ativo"
          value={usuario.ativo ? "false" : "true"}
        />
        <button
          type="submit"
          disabled={ehProprio || pendenteAtivo}
          className={
            usuario.ativo
              ? "flex min-h-11 items-center rounded-md border border-negativo px-3 font-medium text-negativo hover:bg-fundo disabled:opacity-60"
              : "flex min-h-11 items-center rounded-md border border-positivo px-3 font-medium text-positivo hover:bg-fundo disabled:opacity-60"
          }
        >
          {usuario.ativo ? "Desativar" : "Ativar"}
        </button>
        {ehProprio ? (
          <span className="text-sm text-tinta/60">(você)</span>
        ) : null}
      </form>
      <Mensagem estado={estadoAtivo} />
    </div>
  );
}
