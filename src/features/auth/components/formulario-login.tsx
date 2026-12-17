"use client";

import Link from "next/link";
import { useActionState } from "react";
import { entrar, type EstadoFormulario } from "../actions";
import { Alerta, BotaoEnviar, Campo } from "@/components/formulario";

export function FormularioLogin({ proximo }: { proximo?: string }) {
  const [estado, enviar, pendente] = useActionState<
    EstadoFormulario,
    FormData
  >(entrar, null);

  return (
    <form action={enviar} noValidate className="flex flex-col gap-4">
      {estado?.erro ? <Alerta tipo="erro">{estado.erro}</Alerta> : null}
      <Campo id="email" rotulo="E-mail" nome="email" tipo="email" completar="email" />
      <Campo
        id="senha"
        rotulo="Senha"
        nome="senha"
        tipo="password"
        completar="current-password"
      />
      <input type="hidden" name="next" value={proximo ?? "/painel"} />
      <BotaoEnviar rotulo="Entrar" rotuloPendente="Entrando..." pendente={pendente} />
      <p className="text-sm">
        <Link
          href="/recuperar"
          className="font-medium text-primaria underline-offset-4 hover:underline"
        >
          Esqueci minha senha
        </Link>
      </p>
    </form>
  );
}
