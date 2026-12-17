import { z } from "zod";

const email = z
  .string({ error: "Informe o e-mail." })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Informe um e-mail válido." }));

const senhaNova = z
  .string({ error: "Informe a nova senha." })
  .min(8, { error: "A senha deve ter pelo menos 8 caracteres." })
  .max(72, { error: "A senha é longa demais." });

export const entrarSchema = z.object({
  email,
  senha: z.string({ error: "Informe a senha." }).min(1, {
    error: "Informe a senha.",
  }),
});

export const recuperarSchema = z.object({ email });

export const redefinirSchema = z
  .object({
    senha: senhaNova,
    confirmarSenha: z
      .string({ error: "Confirme a nova senha." })
      .min(1, { error: "Confirme a nova senha." }),
  })
  .refine((dados) => dados.senha === dados.confirmarSenha, {
    error: "As senhas não conferem.",
    path: ["confirmarSenha"],
  });
