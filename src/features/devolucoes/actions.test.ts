import { beforeEach, describe, expect, it, vi } from "vitest";

const ID_ADMIN = "11111111-1111-4111-8111-111111111111";
const ID_PEDIDO = "22222222-2222-4222-8222-222222222222";
const ID_ITEM = "33333333-3333-4333-8333-333333333333";
const ID_DEVOLUCAO = "44444444-4444-4444-8444-444444444444";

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

import {
  concluirDevolucao,
  registrarCancelamento,
  registrarDevolucao,
} from "./actions";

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
    data: { devolucao_id: ID_DEVOLUCAO, cancelamento_id: ID_DEVOLUCAO },
    error: null,
  });
});

describe("registrarDevolucao", () => {
  it("leitor nao registra", async () => {
    mocks.exigirPapel.mockResolvedValue(null);
    const estado = await registrarDevolucao(
      null,
      formulario({
        pedidoId: ID_PEDIDO,
        itemId: ID_ITEM,
        quantidade: "1",
        dataAbertura: "2026-12-05",
        motivo: "Avariada",
      }),
    );
    expect(estado?.erro).toContain("Sem permissão");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("chama a RPC com os campos validados e audita", async () => {
    const estado = await registrarDevolucao(
      null,
      formulario({
        pedidoId: ID_PEDIDO,
        itemId: ID_ITEM,
        quantidade: "1",
        dataAbertura: "2026-12-05",
        motivo: "Avariada",
      }),
    );
    expect(mocks.rpc).toHaveBeenCalledWith("registrar_devolucao", {
      p_pedido_id: ID_PEDIDO,
      p_item_id: ID_ITEM,
      p_quantidade: 1,
      p_data_abertura: "2026-12-05",
      p_motivo: "Avariada",
    });
    expect(mocks.auditar).toHaveBeenCalledWith(
      ID_ADMIN,
      "registrar_devolucao",
      "devolucoes",
      null,
      expect.objectContaining({ devolucao_id: ID_DEVOLUCAO }),
    );
    expect(estado?.mensagem).toBe("Devolução registrada.");
  });

  it("repassa o erro de dominio do banco", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "quantidade maior que o restante do item" },
    });
    const estado = await registrarDevolucao(
      null,
      formulario({
        pedidoId: ID_PEDIDO,
        itemId: ID_ITEM,
        quantidade: "9",
        dataAbertura: "2026-12-05",
        motivo: "Avariada",
      }),
    );
    expect(estado?.erro).toContain("quantidade maior");
  });
});

describe("concluirDevolucao", () => {
  it("rejeita condicao invalida sem chamar o SQL", async () => {
    const estado = await concluirDevolucao(
      null,
      formulario({
        devolucaoId: ID_DEVOLUCAO,
        dataConclusao: "2026-12-06",
        condicao: "quebrado",
      }),
    );
    expect(estado?.erro).toBeDefined();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("conclui com condicao revendavel", async () => {
    const estado = await concluirDevolucao(
      null,
      formulario({
        devolucaoId: ID_DEVOLUCAO,
        dataConclusao: "2026-12-06",
        condicao: "revendavel",
      }),
    );
    expect(mocks.rpc).toHaveBeenCalledWith("concluir_devolucao", {
      p_devolucao_id: ID_DEVOLUCAO,
      p_data_conclusao: "2026-12-06",
      p_condicao: "revendavel",
    });
    expect(estado?.mensagem).toBe("Devolução concluída.");
  });
});

describe("registrarCancelamento", () => {
  it("chama a RPC de cancelamento", async () => {
    const estado = await registrarCancelamento(
      null,
      formulario({
        pedidoId: ID_PEDIDO,
        data: "2026-12-03",
        motivo: "Cliente desistiu",
      }),
    );
    expect(mocks.rpc).toHaveBeenCalledWith("registrar_cancelamento", {
      p_pedido_id: ID_PEDIDO,
      p_data: "2026-12-03",
      p_motivo: "Cliente desistiu",
    });
    expect(estado?.mensagem).toBe("Pedido cancelado.");
  });
});
