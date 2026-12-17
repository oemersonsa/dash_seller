"use client";

import { useActionState } from "react";
import { Alerta, BotaoEnviar, Campo, CampoSelecao } from "@/components/formulario";
import { vincularSku, type EstadoFormularioCatalogo } from "../actions";
import type { LojaListada, Produto } from "../queries";

export function FormularioSku({
  lojas,
  produtos,
}: {
  lojas: LojaListada[];
  produtos: Produto[];
}) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormularioCatalogo,
    FormData
  >(vincularSku, null);

  return (
    <form
      action={enviar}
      noValidate
      className="flex flex-col gap-4 rounded-md border border-tinta/10 bg-superficie p-4"
    >
      <h3 className="font-semibold text-tinta">Vincular SKU da plataforma</h3>
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <CampoSelecao
        id="sku-loja"
        rotulo="Loja"
        nome="lojaId"
        opcoes={lojas.map((l) => ({
          valor: l.id,
          rotulo: `${l.plataformaNome} · ${l.nome}`,
        }))}
      />
      <Campo
        id="sku-externo"
        rotulo="SKU externo"
        nome="skuExterno"
        tipo="text"
        completar="off"
      />
      <CampoSelecao
        id="sku-produto"
        rotulo="Produto"
        nome="produtoId"
        opcoes={produtos.map((p) => ({
          valor: p.id,
          rotulo: `${p.sku_interno} · ${p.nome}`,
        }))}
      />
      <BotaoEnviar rotulo="Vincular SKU" rotuloPendente="Vinculando..." pendente={pendente} />
    </form>
  );
}
