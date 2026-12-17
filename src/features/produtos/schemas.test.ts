import { describe, expect, it } from "vitest";
import {
  adicionarCustoSchema,
  adicionarImpostoSchema,
  criarPlataformaSchema,
} from "./schemas";

const idValido = "33333333-3333-4333-8333-333333333333";

describe("schemas do catalogo", () => {
  it("converte custo e embalagem de reais para centavos", () => {
    const parsed = adicionarCustoSchema.parse({
      produtoId: idValido,
      custo: "35,00",
      embalagem: "2,50",
      vigenteDesde: "2026-01-01",
    });
    expect(parsed.custo).toBe(3500);
    expect(parsed.embalagem).toBe(250);
  });

  it("aceita embalagem vazia como zero e rejeita valor invalido", () => {
    const parsed = adicionarCustoSchema.parse({
      produtoId: idValido,
      custo: "10",
      embalagem: " ",
      vigenteDesde: "2026-01-01",
    });
    expect(parsed.embalagem).toBe(0);
    expect(
      adicionarCustoSchema.safeParse({
        produtoId: idValido,
        custo: "abc",
        embalagem: "",
        vigenteDesde: "2026-01-01",
      }).success,
    ).toBe(false);
  });

  it("converte aliquota percentual para pontos-base", () => {
    const parsed = adicionarImpostoSchema.parse({
      aliquotaBps: "6,5",
      vigenteDesde: "2026-09-01",
    });
    expect(parsed.aliquotaBps).toBe(650);
    expect(
      adicionarImpostoSchema.safeParse({
        aliquotaBps: "101",
        vigenteDesde: "2026-09-01",
      }).success,
    ).toBe(false);
  });

  it("valida o formato do slug da plataforma", () => {
    expect(
      criarPlataformaSchema.safeParse({
        nome: "Mercado Livre",
        slug: "Mercado Livre!",
      }).success,
    ).toBe(false);
    expect(
      criarPlataformaSchema.safeParse({
        nome: "Mercado Livre",
        slug: "mercado-livre",
      }).success,
    ).toBe(true);
  });
});
