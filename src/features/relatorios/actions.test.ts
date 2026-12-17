import { beforeEach, describe, expect, it, vi } from "vitest";

const ID_ADMIN = "11111111-1111-4111-8111-111111111111";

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

import { fecharMes, reabrirMes } from "./actions";

function formulario(valores: Record<string, string>) {
  const formData = new FormData();
  Object.entries(valores).forEach(([chave, valor]) =>
    formData.set(chave, valor),
  );
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.exigirPapel.mockResolvedValue({
    usuarioId: ID_ADMIN,
    papel: "admin",
    ativo: true,
  });
  mocks.rpc.mockResolvedValue({
    data: { fechamento_id: "99999999-9999-4999-8999-999999999999" },
    error: null,
  });
});

describe("fecharMes", () => {
  it("operador nao fecha", async () => {
    mocks.exigirPapel.mockResolvedValue(null);
    const estado = await fecharMes(
      null,
      formulario({ mes: "2026-12-01", plataformaId: "" }),
    );
    expect(estado?.erro).toContain("Sem permissão");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("chama a RPC e audita", async () => {
    const estado = await fecharMes(
      null,
      formulario({ mes: "2026-12-01", plataformaId: "" }),
    );
    expect(mocks.rpc).toHaveBeenCalledWith("fechar_mes", {
      p_mes: "2026-12-01",
      p_plataforma_id: undefined,
    });
    expect(mocks.auditar).toHaveBeenCalledWith(
      ID_ADMIN,
      "fechar_mes",
      "fechamentos",
      null,
      expect.objectContaining({ mes: "2026-12-01" }),
    );
    expect(estado?.mensagem).toContain("fechado");
  });

  it("devolve a mensagem de mes ja fechado", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "mes ja fechado neste escopo; reabra para fechar de novo" },
    });
    const estado = await fecharMes(
      null,
      formulario({ mes: "2026-12-01", plataformaId: "" }),
    );
    expect(estado?.erro).toContain("ja fechado");
  });
});

describe("reabrirMes", () => {
  it("chama a RPC de reabertura", async () => {
    const estado = await reabrirMes(
      null,
      formulario({ mes: "2026-12-01", plataformaId: "" }),
    );
    expect(mocks.rpc).toHaveBeenCalledWith("reabrir_mes", {
      p_mes: "2026-12-01",
      p_plataforma_id: undefined,
    });
    expect(estado?.mensagem).toBe("Mês reaberto.");
  });
});
