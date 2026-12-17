import { z } from "zod";

export const papeisUsuario = [
  "admin",
  "gerente",
  "operador",
  "leitor",
] as const;

export type PapelUsuario = (typeof papeisUsuario)[number];

export const rotulosPapel: Record<PapelUsuario, string> = {
  admin: "Admin",
  gerente: "Gerente",
  operador: "Operador",
  leitor: "Leitor",
};

const email = z
  .string({ error: "Informe o e-mail." })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Informe um e-mail válido." }));

export const convidarSchema = z.object({
  nome: z
    .string({ error: "Informe o nome." })
    .trim()
    .min(2, { error: "O nome é curto demais." })
    .max(120, { error: "O nome é longo demais." }),
  email,
  papel: z.enum(papeisUsuario, { error: "Escolha um papel válido." }),
});

export const definirPapelSchema = z.object({
  id: z.uuid({ error: "Usuário inválido." }),
  papel: z.enum(papeisUsuario, { error: "Escolha um papel válido." }),
});

export const definirAtivoSchema = z.object({
  id: z.uuid({ error: "Usuário inválido." }),
  ativo: z
    .string({ error: "Informe a situação." })
    .transform((valor) => valor === "true"),
});
