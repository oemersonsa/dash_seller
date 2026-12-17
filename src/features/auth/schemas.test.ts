import { describe, expect, it } from "vitest";
import { entrarSchema, recuperarSchema, redefinirSchema } from "./schemas";

describe("schemas de autenticacao", () => {
  it("aceita login valido e normaliza o e-mail", () => {
    const parsed = entrarSchema.parse({
      email: "  Pessoa@Exemplo.com ",
      senha: "segredo",
    });
    expect(parsed.email).toBe("pessoa@exemplo.com");
  });

  it("rejeita e-mail invalido no login e na recuperacao", () => {
    expect(
      entrarSchema.safeParse({ email: "sem-arroba", senha: "x" }).success,
    ).toBe(false);
    expect(recuperarSchema.safeParse({ email: "x@" }).success).toBe(false);
  });

  it("rejeita senha nova curta e confirmacao diferente", () => {
    expect(
      redefinirSchema.safeParse({ senha: "curta", confirmarSenha: "curta" })
        .success,
    ).toBe(false);
    const diferente = redefinirSchema.safeParse({
      senha: "nova-senha-8",
      confirmarSenha: "outra-senha-8",
    });
    expect(diferente.success).toBe(false);
    if (!diferente.success) {
      expect(diferente.error.issues[0]?.message).toBe("As senhas não conferem.");
    }
  });

  it("aceita redefinicao valida", () => {
    expect(
      redefinirSchema.safeParse({
        senha: "nova-senha-8",
        confirmarSenha: "nova-senha-8",
      }).success,
    ).toBe(true);
  });
});
