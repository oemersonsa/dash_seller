"use client";

import { useActionState, useState } from "react";
import { Alerta, BotaoEnviar } from "@/components/formulario";
import {
  fecharMes,
  reabrirMes,
  type EstadoFormularioFechamento,
} from "../actions";

export function FormularioFechamento({
  mesIso,
  plataformaId,
  plataformas,
  fechado,
}: {
  mesIso: string;
  plataformaId: string;
  plataformas: { id: string; nome: string }[];
  fechado: boolean;
}) {
  const [confirmandoReabrir, setConfirmandoReabrir] = useState(false);
  const [estadoFechar, enviarFechar, pendenteFechar] = useActionState<
    EstadoFormularioFechamento,
    FormData
  >(fecharMes, null);
  const [estadoReabrir, enviarReabrir, pendenteReabrir] = useActionState<
    EstadoFormularioFechamento,
    FormData
  >(reabrirMes, null);
  const estado = estadoFechar ?? estadoReabrir;

  return (
    <div className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4">
      <h3 className="font-semibold text-tinta">Fechamento do mês</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}

      {fechado ? (
        <form
          action={(formData) => {
            enviarReabrir(formData);
            setConfirmandoReabrir(false);
          }}
          className="flex flex-col gap-3"
        >
          <input type="hidden" name="mes" value={mesIso} />
          <input type="hidden" name="plataformaId" value={plataformaId} />
          {confirmandoReabrir ? (
            <>
              <p className="text-sm text-negativo">
                Reabrir apaga a foto do fechamento deste escopo. Confirmar?
              </p>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={pendenteReabrir}
                  className="flex min-h-11 flex-1 items-center justify-center rounded-md bg-negativo px-4 font-semibold text-superficie hover:opacity-90 disabled:opacity-60"
                >
                  {pendenteReabrir ? "Reabrindo..." : "Reabrir mês mesmo"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmandoReabrir(false)}
                  className="flex min-h-11 items-center justify-center rounded-md border border-tinta/20 bg-superficie px-4 font-medium text-tinta hover:bg-fundo"
                >
                  Voltar
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmandoReabrir(true)}
              className="flex min-h-11 items-center justify-center rounded-md border border-negativo px-4 font-semibold text-negativo hover:bg-fundo"
            >
              Reabrir mês…
            </button>
          )}
        </form>
      ) : (
        <form action={enviarFechar} className="flex flex-col gap-3">
          <input type="hidden" name="mes" value={mesIso} />
          <div>
            <label
              htmlFor="fechamento-plataforma"
              className="text-sm font-medium text-tinta"
            >
              Escopo
            </label>
            <select
              id="fechamento-plataforma"
              name="plataformaId"
              defaultValue={plataformaId}
              className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
            >
              <option value="">Total (todas)</option>
              {plataformas.map((plataforma) => (
                <option key={plataforma.id} value={plataforma.id}>
                  {plataforma.nome}
                </option>
              ))}
            </select>
          </div>
          <BotaoEnviar
            rotulo="Fechar mês"
            rotuloPendente="Fechando..."
            pendente={pendenteFechar}
          />
          <p className="text-sm text-tinta/60">
            Fecha guardando a foto dos números do escopo escolhido para
            este mês. Lançamentos retroativos depois disso são avisados
            na tela.
          </p>
        </form>
      )}
    </div>
  );
}
