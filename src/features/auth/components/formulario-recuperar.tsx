"use client";

import Link from "next/link";
import { useActionState } from "react";
import { solicitarRecuperacao, type EstadoFormulario } from "../actions";
import { Alerta, BotaoEnviar, Campo } from "@/components/formulario";

export function FormularioRecuperar() {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormulario,
    FormData
  >(solicitarRecuperacao, null);

  return (
    <form action={enviar} noValidate className="flex flex-col gap-4">
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      {estado?.mensagem ? (
        <Alerta tipo="sucesso">{estado.mensagem}</Alerta>
      ) : null}
      <Campo id="email" rotulo="E-mail" nome="email" tipo="email" completar="email" />
      <BotaoEnviar
        rotulo="Enviar link de recuperação"
        rotuloPendente="Enviando..."
        pendente={pendente}
      />
      <p className="text-sm">
        <Link
          href="/login"
          className="font-medium text-primaria underline-offset-4 hover:underline"
        >
          Voltar para o login
        </Link>
      </p>
    </form>
  );
}
