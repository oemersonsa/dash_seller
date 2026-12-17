import { beforeEach, describe, expect, it, vi } from "vitest";

const ID_ADMIN = "11111111-1111-4111-8111-111111111111";
const ID_PENDENCIA = "55555555-5555-4555-8555-555555555555";

const mocks = vi.hoisted(() => ({
  exigirPapel: vi.fn(),
  auditar: vi.fn(async () => {}),
  rpc: vi.fn(),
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
    rpc: (nome: string, params: unknown) => mocks.rpc(nome, params),
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { resolverPendencia } from "./actions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.exigirPapel.mockResolvedValue({
    usuarioId: ID_ADMIN,
    papel: "admin",
    ativo: true,
  });
  mocks.rpc.mockResolvedValue({
    data: {
      pendencia_id: ID_PENDENCIA,
      tipo: "sku_sem_vinculo",
      resolvida: true,
    },
    error: null,
  });
});

describe("resolverPendencia", () => {
  it("leitor nao resolve", async () => {
    mocks.exigirPapel.mockResolvedValue(null);
    const resultado = await resolverPendencia({ pendenciaId: ID_PENDENCIA });
    expect(resultado.ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("chama a funcao SQL e audita", async () => {
    const resultado = await resolverPendencia({ pendenciaId: ID_PENDENCIA });
    expect(resultado.ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("resolver_pendencia", {
      p_pendencia_id: ID_PENDENCIA,
      p_decisao: undefined,
    });
    expect(mocks.auditar).toHaveBeenCalledWith(
      ID_ADMIN,
      "resolver_pendencia",
      "pendencias",
      null,
      expect.objectContaining({ tipo: "sku_sem_vinculo" }),
    );
  });

  it("repassa a decisao de conflito", async () => {
    const resultado = await resolverPendencia({
      pendenciaId: ID_PENDENCIA,
      decisao: "aceitar_importado",
    });
    expect(resultado.ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "resolver_pendencia",
      expect.objectContaining({ p_decisao: "aceitar_importado" }),
    );
  });

  it("rejeita decisao invalida sem chamar o SQL", async () => {
    const resultado = await resolverPendencia({
      pendenciaId: ID_PENDENCIA,
      decisao: "forcar",
    });
    expect(resultado.ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("devolve a mensagem da funcao SQL ao usuario", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "SKU X ainda nao vinculado em Produtos" },
    });
    const resultado = await resolverPendencia({ pendenciaId: ID_PENDENCIA });
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.erro).toContain("ainda nao vinculado");
    }
  });
});
