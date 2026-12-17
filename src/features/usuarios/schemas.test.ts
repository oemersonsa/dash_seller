import { describe, expect, it } from "vitest";
import {
  convidarSchema,
  definirAtivoSchema,
  definirPapelSchema,
} from "./schemas";

const idValido = "33333333-3333-4333-8333-333333333333";

describe("schemas de usuarios", () => {
  it("aceita convite valido normalizando o e-mail", () => {
    const parsed = convidarSchema.parse({
      nome: "Pessoa Nova",
      email: "  Pessoa@Exemplo.com ",
      papel: "operador",
    });
    expect(parsed.email).toBe("pessoa@exemplo.com");
  });

  it("rejeita papel fora da lista e nome curto", () => {
    expect(
      convidarSchema.safeParse({
        nome: "Pessoa Nova",
        email: "pessoa@exemplo.com",
        papel: "root",
      }).success,
    ).toBe(false);
    expect(
      convidarSchema.safeParse({
        nome: "A",
        email: "pessoa@exemplo.com",
        papel: "leitor",
      }).success,
    ).toBe(false);
  });

  it("valida id e papel ao definir papel", () => {
    expect(
      definirPapelSchema.safeParse({ id: idValido, papel: "gerente" }).success,
    ).toBe(true);
    expect(
      definirPapelSchema.safeParse({ id: "não-eh-uuid", papel: "gerente" })
        .success,
    ).toBe(false);
  });

  it("converte ativo texto para booleano", () => {
    expect(
      definirAtivoSchema.parse({ id: idValido, ativo: "true" }).ativo,
    ).toBe(true);
    expect(
      definirAtivoSchema.parse({ id: idValido, ativo: "false" }).ativo,
    ).toBe(false);
  });
});
