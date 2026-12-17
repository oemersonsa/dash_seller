"use client";

import { useActionState } from "react";
import { Alerta, BotaoEnviar, Campo, CampoSelecao } from "@/components/formulario";
import { criarLoja, type EstadoFormularioCatalogo } from "../actions";
import type { Plataforma } from "../queries";

export function FormularioLoja({ plataformas }: { plataformas: Plataforma[] }) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioCatalogo,
    FormData
  >(criarLoja, null);

  return (
    <form
      action={enviar}
      noValidate
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h3 className="font-semibold text-tinta">Nova loja</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <CampoSelecao
        id="loja-plataforma"
        rotulo="Plataforma"
        nome="plataformaId"
        opcoes={plataformas.map((p) => ({ valor: p.id, rotulo: p.nome }))}
      />
      <Campo id="loja-nome" rotulo="Nome" nome="nome" tipo="text" completar="off" />
      <BotaoEnviar rotulo="Criar loja" rotuloPendente="Criando..." pendente={pendente} />
    </form>
  );
}
