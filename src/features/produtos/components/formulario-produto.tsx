"use client";

import { useActionState } from "react";
import { Alerta, BotaoEnviar, Campo } from "@/components/formulario";
import { criarProduto, type EstadoFormularioCatalogo } from "../actions";

export function FormularioProduto() {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioCatalogo,
    FormData
  >(criarProduto, null);

  return (
    <form
      action={enviar}
      noValidate
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h3 className="font-semibold text-tinta">Novo produto</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <Campo
        id="produto-sku"
        rotulo="SKU interno"
        nome="skuInterno"
        tipo="text"
        completar="off"
      />
      <Campo id="produto-nome" rotulo="Nome" nome="nome" tipo="text" completar="off" />
      <BotaoEnviar rotulo="Criar produto" rotuloPendente="Criando..." pendente={pendente} />
    </form>
  );
}
