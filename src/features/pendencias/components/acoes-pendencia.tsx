"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { resolverPendencia } from "../actions";

export function AcoesPendencia({
  pendenciaId,
  tipo,
  podeResolver,
}: {
  pendenciaId: string;
  tipo: string;
  podeResolver: boolean;
}) {
  const roteador = useRouter();
  const [confirmandoAceitar, setConfirmandoAceitar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!podeResolver) {
    return null;
  }

  async function resolver(decisao?: "manter_atual" | "aceitar_importado") {
    setOcupado(true);
    setErro(null);
    try {
      const resultado = await resolverPendencia({
        pendenciaId,
        ...(decisao ? { decisao } : {}),
      });
      if (!resultado.ok) {
        setErro(resultado.erro);
        return;
      }
      roteador.refresh();
    } finally {
      setOcupado(false);
      setConfirmandoAceitar(false);
    }
  }

  return (
    <span className="flex flex-col gap-2">
      <span className="flex flex-wrap gap-2">
        {tipo === "conflito_status" ? (
          <>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void resolver("manter_atual")}
              className="flex min-h-11 items-center rounded-md border border-tinta/20 bg-superficie px-3 font-medium text-tinta hover:bg-fundo disabled:opacity-60"
            >
              Manter atual
            </button>
            {confirmandoAceitar ? (
              <>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => void resolver("aceitar_importado")}
                  className="flex min-h-11 items-center rounded-md bg-negativo px-3 font-medium text-superficie hover:opacity-90 disabled:opacity-60"
                >
                  {ocupado ? "Resolvendo..." : "Aceitar importado mesmo"}
                </button>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => setConfirmandoAceitar(false)}
                  className="flex min-h-11 items-center rounded-md border border-tinta/20 bg-superficie px-3 font-medium text-tinta hover:bg-fundo"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => setConfirmandoAceitar(true)}
                className="flex min-h-11 items-center rounded-md border border-negativo px-3 font-medium text-negativo hover:bg-fundo disabled:opacity-60"
              >
                Aceitar importado
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void resolver()}
            className="flex min-h-11 items-center rounded-md bg-primaria px-4 font-semibold text-superficie hover:opacity-90 disabled:opacity-60"
          >
            {ocupado ? "Resolvendo..." : "Resolver"}
          </button>
        )}
      </span>
      {erro ? (
        <span role="alert" className="text-sm text-negativo">
          {erro}
        </span>
      ) : null}
    </span>
  );
}
