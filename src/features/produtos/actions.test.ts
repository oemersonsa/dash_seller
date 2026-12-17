import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exigirPapel: vi.fn(),
  inserirSingle: vi.fn(),
  inserirValores: [] as unknown[],
  erroInsert: null as { code?: string; message: string } | null,
  atualizar: vi.fn(
    async (valores: unknown, coluna: string, id: string) => {
      void valores;
      void coluna;
      void id;
      return { error: null };
    },
  ),
  auditar: vi.fn(async () => {}),
}));

vi.mock("@/lib/auth/perfil", () => ({
  exigirPapel: mocks.exigirPapel,
  buscarPerfilAtual: mocks.exigirPapel,
}));

vi.mock("@/lib/auditoria", () => ({
  registrarAuditoria: mocks.auditar,
}));

vi.mock("@/lib/supabase/server", () => ({
  criarClienteServidor: async () => ({
    from: () => ({
      insert: (valores: unknown) => {
        mocks.inserirValores.push(valores);
        const resultado = Promise.resolve({ error: mocks.erroInsert });
        return Object.assign(resultado, {
          select: () => ({ single: mocks.inserirSingle }),
        });
      },
      update: (valores: unknown) => ({
        eq: (coluna: string, id: string) =>
          mocks.atualizar(valores, coluna, id),
      }),
    }),
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import {
  adicionarCusto,
  adicionarImposto,
  criarProduto,
} from "./actions";

const ID_ADMIN = "11111111-1111-4111-8111-111111111111";
const ID_PRODUTO = "33333333-3333-4333-8333-333333333333";

function formulario(valores: Record<string, string>) {
  const formData = new FormData();
  Object.entries(valores).forEach(([chave, valor]) =>
    formData.set(chave, valor),
  );
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.inserirValores.length = 0;
  mocks.erroInsert = null;
  mocks.exigirPapel.mockResolvedValue({
    usuarioId: ID_ADMIN,
    papel: "admin",
    ativo: true,
  });
  mocks.inserirSingle.mockResolvedValue({ data: { id: ID_PRODUTO } });
});

describe("criarProduto", () => {
  it("operador nao cria produto", async () => {
    mocks.exigirPapel.mockResolvedValue(null);
    const estado = await criarProduto(
      null,
      formulario({ skuInterno: "CANECA-01", nome: "Caneca" }),
    );
    expect(estado?.erro).toContain("Sem permissão");
    expect(mocks.inserirValores).toHaveLength(0);
  });

  it("gestor cria produto e audita", async () => {
    const estado = await criarProduto(
      null,
      formulario({ skuInterno: "CANECA-01", nome: "Caneca" }),
    );
    expect(mocks.inserirValores).toEqual([
      { sku_interno: "CANECA-01", nome: "Caneca" },
    ]);
    expect(mocks.auditar).toHaveBeenCalledWith(
      ID_ADMIN,
      "criar_produto",
      "produtos",
      null,
      expect.objectContaining({ sku_interno: "CANECA-01" }),
    );
    expect(estado?.mensagem).toBe("Produto criado.");
  });

  it("sku interno duplicado vira mensagem amigavel", async () => {
    mocks.inserirSingle.mockResolvedValue({
      data: null,
      error: { code: "23505", message: "duplicate key" },
    });
    const estado = await criarProduto(
      null,
      formulario({ skuInterno: "CANECA-01", nome: "Caneca" }),
    );
    expect(estado?.erro).toContain("SKU interno");
  });
});

describe("adicionarCusto", () => {
  it("grava centavos inteiros", async () => {
    const estado = await adicionarCusto(
      null,
      formulario({
        produtoId: ID_PRODUTO,
        custo: "35,00",
        embalagem: "2,50",
        vigenteDesde: "2026-01-01",
      }),
    );
    expect(mocks.inserirValores).toEqual([
      {
        produto_id: ID_PRODUTO,
        custo: 3500,
        embalagem: 250,
        vigente_desde: "2026-01-01",
      },
    ]);
    expect(estado?.mensagem).toBe("Custo adicionado.");
  });

  it("rejeita valor invalido sem inserir", async () => {
    const estado = await adicionarCusto(
      null,
      formulario({
        produtoId: ID_PRODUTO,
        custo: "abc",
        embalagem: "",
        vigenteDesde: "2026-01-01",
      }),
    );
    expect(estado?.erro).toContain("reais");
    expect(mocks.inserirValores).toHaveLength(0);
  });

  it("vigencia duplicada vira mensagem amigavel", async () => {
    mocks.erroInsert = { code: "23505", message: "duplicate key" };
    const estado = await adicionarCusto(
      null,
      formulario({
        produtoId: ID_PRODUTO,
        custo: "35,00",
        embalagem: "",
        vigenteDesde: "2026-01-01",
      }),
    );
    expect(estado?.erro).toContain("vigência");
  });
});

describe("adicionarImposto", () => {
  it("grava aliquota em pontos-base", async () => {
    const estado = await adicionarImposto(
      null,
      formulario({ aliquota: "6,5", vigenteDesde: "2026-09-01" }),
    );
    expect(mocks.inserirValores).toEqual([
      { aliquota_bps: 650, vigente_desde: "2026-09-01" },
    ]);
    expect(estado?.mensagem).toBe("Alíquota adicionada.");
  });
});
