"use client";

import { useActionState } from "react";
import { Alerta, BotaoEnviar, Campo, CampoSelecao } from "@/components/formulario";
import { adicionarCusto, type EstadoFormularioCatalogo } from "../actions";
import type { Produto } from "../queries";

export function FormularioCusto({
  produtos,
  hoje,
}: {
  produtos: Produto[];
  hoje: string;
}) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioCatalogo,
    FormData
  >(adicionarCusto, null);

  return (
    <form
      action={enviar}
      noValidate
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h3 className="font-semibold text-tinta">Novo custo (vigência)</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <CampoSelecao
        id="custo-produto"
        rotulo="Produto"
        nome="produtoId"
        opcoes={produtos.map((p) => ({
          valor: p.id,
          rotulo: `${p.sku_interno} · ${p.nome}`,
        }))}
      />
      <Campo
        id="custo-valor"
        rotulo="Custo (R$)"
        nome="custo"
        tipo="text"
        completar="off"
      />
      <Campo
        id="custo-embalagem"
        rotulo="Embalagem (R$)"
        nome="embalagem"
        tipo="text"
        completar="off"
      />
      <div>
        <label
          htmlFor="custo-vigencia"
          className="text-sm font-medium text-tinta"
        >
          Válido desde
        </label>
        <input
          id="custo-vigencia"
          name="vigenteDesde"
          type="date"
          required
          defaultValue={hoje}
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        />
      </div>
      <BotaoEnviar
        rotulo="Adicionar custo"
        rotuloPendente="Adicionando..."
        pendente={pendente}
      />
    </form>
  );
}
