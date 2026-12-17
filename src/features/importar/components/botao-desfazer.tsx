"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { desfazerImportacao } from "../actions";

export function BotaoDesfazer({ importacaoId }: { importacaoId: string }) {
  const roteador = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function desfazer() {
    setOcupado(true);
    setErro(null);
    try {
      const resultado = await desfazerImportacao({ importacaoId });
      if (!resultado.ok) {
        setErro(resultado.erro);
        return;
      }
      roteador.refresh();
    } finally {
      setOcupado(false);
      setConfirmando(false);
    }
  }

  if (!confirmando) {
    return (
      <span className="flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setConfirmando(true)}
          className="flex min-h-11 items-center rounded-md border border-negativo px-3 font-medium text-negativo hover:bg-fundo"
        >
          Desfazer esta importação
        </button>
        {erro ? (
          <span role="alert" className="text-sm text-negativo">
            {erro}
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <span className="flex flex-col gap-2">
      <span className="text-sm text-tinta">
        Desfaz apenas esta última importação confirmada.
      </span>
      <span className="flex gap-2">
        <button
          type="button"
          onClick={() => void desfazer()}
          disabled={ocupado}
          className="flex min-h-11 items-center rounded-md bg-negativo px-3 font-medium text-superficie hover:opacity-90 disabled:opacity-60"
        >
          {ocupado ? "Desfazendo..." : "Desfazer mesmo"}
        </button>
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          disabled={ocupado}
          className="flex min-h-11 items-center rounded-md border border-tinta/20 bg-superficie px-3 font-medium text-tinta hover:bg-fundo"
        >
          Cancelar
        </button>
      </span>
    </span>
  );
}
