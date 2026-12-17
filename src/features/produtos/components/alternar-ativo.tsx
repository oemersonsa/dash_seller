"use client";

import { useActionState } from "react";
import type { EstadoFormularioCatalogo } from "../actions";

type AcaoAlternar = (
  estadoAnterior: EstadoFormularioCatalogo,
  formData: FormData,
) => Promise<EstadoFormularioCatalogo>;

export function AlternarAtivo({
  acao,
  id,
  ativo,
  rotulo,
}: {
  acao: AcaoAlternar;
  id: string;
  ativo: boolean;
  rotulo: string;
}) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioCatalogo,
    FormData
  >(acao, null);

  return (
    <span className="flex flex-col gap-1">
      <form action={enviar}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="ativo" value={ativo ? "false" : "true"} />
        <button
          type="submit"
          disabled={pendente}
          className={
            ativo
              ? "flex min-h-11 items-center rounded-md border border-negativo px-3 font-medium text-negativo hover:bg-fundo disabled:opacity-60"
              : "flex min-h-11 items-center rounded-md border border-positivo px-3 font-medium text-positivo hover:bg-fundo disabled:opacity-60"
          }
        >
          {ativo ? `Desativar ${rotulo}` : `Ativar ${rotulo}`}
        </button>
      </form>
      {estado?.erro ? (
        <span role="alert" className="text-sm text-negativo">
          {estado.erro}
        </span>
      ) : null}
      {estado?.mensagem ? (
        <span role="status" className="text-sm text-positivo">
          {estado.mensagem}
        </span>
      ) : null}
    </span>
  );
}
