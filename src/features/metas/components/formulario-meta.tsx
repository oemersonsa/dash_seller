"use client";

import { useActionState, useState } from "react";
import { Alerta, BotaoEnviar, Campo } from "@/components/formulario";
import { formatarCentavos } from "@/domain/dinheiro";
import { definirMeta, type EstadoFormularioMeta } from "../actions";
import type { MetaListada } from "../queries";

function paraTextoReais(centavos: number | null): string {
  if (centavos === null) return "";
  return formatarCentavos(centavos).replace("R$", "").trim();
}

export function FormularioMeta({
  mesIso,
  plataformas,
  metasExistentes,
}: {
  mesIso: string;
  plataformas: { id: string; nome: string }[];
  metasExistentes: MetaListada[];
}) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioMeta,
    FormData
  >(definirMeta, null);
  const [plataformaId, setPlataformaId] = useState("");
  const metaSelecionada =
    metasExistentes.find(
      (meta) =>
        meta.plataformaId === (plataformaId === "" ? null : plataformaId),
    ) ?? null;

  return (
    <form
      action={enviar}
      noValidate
      key={`${plataformaId}-${metaSelecionada?.id ?? "nova"}`}
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h3 className="font-semibold text-tinta">Definir meta do mês</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <input type="hidden" name="mes" value={mesIso} />
      <div>
        <label
          htmlFor="meta-plataforma"
          className="text-sm font-medium text-tinta"
        >
          Escopo
        </label>
        <select
          id="meta-plataforma"
          name="plataformaId"
          value={plataformaId}
          onChange={(evento) => setPlataformaId(evento.target.value)}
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
      <Campo
        id="meta-faturamento"
        rotulo="Meta de faturamento líquido (R$)"
        nome="faturamento"
        tipo="text"
        completar="off"
        defaultValue={paraTextoReais(metaSelecionada?.faturamento ?? null)}
      />
      <Campo
        id="meta-margem"
        rotulo="Meta de margem (R$, opcional)"
        nome="margem"
        tipo="text"
        completar="off"
        defaultValue={paraTextoReais(metaSelecionada?.margem ?? null)}
      />
      <BotaoEnviar
        rotulo="Salvar meta"
        rotuloPendente="Salvando..."
        pendente={pendente}
      />
      <p className="text-sm text-tinta/60">
        {metaSelecionada
          ? "Já existe meta neste escopo: salvar atualiza os valores."
          : "Salvar cria a meta deste escopo para o mês."}
      </p>
    </form>
  );
}
