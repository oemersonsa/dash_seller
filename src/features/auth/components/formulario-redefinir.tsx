"use client";

import { useActionState } from "react";
import { redefinirSenha, type EstadoFormulario } from "../actions";
import { Alerta, BotaoEnviar, Campo } from "@/components/formulario";

export function FormularioRedefinir() {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormulario,
    FormData
  >(redefinirSenha, null);

  return (
    <form action={enviar} noValidate className="flex flex-col gap-4">
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      <Campo
        id="senha"
        rotulo="Nova senha"
        nome="senha"
        tipo="password"
        completar="new-password"
      />
      <Campo
        id="confirmarSenha"
        rotulo="Confirmar nova senha"
        nome="confirmarSenha"
        tipo="password"
        completar="new-password"
      />
      <BotaoEnviar
        rotulo="Redefinir senha"
        rotuloPendente="Redefinindo..."
        pendente={pendente}
      />
    </form>
  );
}
