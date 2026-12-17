import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  perfilAtualSingle: vi.fn(),
  inviteUserByEmail: vi.fn(),
  perfilAlvoSingle: vi.fn(),
  atualizarPerfil: vi.fn(
    async (valores: unknown, coluna: string, id: string) => {
      void valores;
      void coluna;
      void id;
      return { error: null };
    },
  ),
  inserirAuditoria: vi.fn(async () => ({ error: null })),
}));

vi.mock("@/lib/supabase/server", () => ({
  criarClienteServidor: async () => ({
    auth: { getUser: mocks.getUser },
    from: () => ({
      select: () => ({
        eq: () => ({ single: mocks.perfilAtualSingle }),
      }),
    }),
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  criarClienteAdmin: () => ({
    auth: { admin: { inviteUserByEmail: mocks.inviteUserByEmail } },
    from: (tabela: string) =>
      tabela === "auditoria"
        ? { insert: mocks.inserirAuditoria }
        : {
            select: () => ({
              eq: () => ({ single: mocks.perfilAlvoSingle }),
            }),
            update: (valores: unknown) => ({
              eq: (coluna: string, id: string) =>
                mocks.atualizarPerfil(valores, coluna, id),
            }),
          },
  }),
}));

vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ host: "loja.exemplo:3000", "x-forwarded-proto": "https" }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { convidar, definirAtivo, definirPapel } from "./actions";

const ID_ADMIN = "11111111-1111-4111-8111-111111111111";
const ID_ALVO = "33333333-3333-4333-8333-333333333333";

function formulario(valores: Record<string, string>) {
  const formData = new FormData();
  Object.entries(valores).forEach(([chave, valor]) =>
    formData.set(chave, valor),
  );
  return formData;
}

function definirAtor(papel: string, ativo: boolean, id = ID_ADMIN) {
  mocks.getUser.mockResolvedValue({ data: { user: { id } } });
  mocks.perfilAtualSingle.mockResolvedValue({ data: { papel, ativo } });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.atualizarPerfil.mockClear();
  mocks.inserirAuditoria.mockClear();
  definirAtor("admin", true);
  mocks.perfilAlvoSingle.mockResolvedValue({
    data: { papel: "leitor", ativo: true },
  });
});

describe("convidar", () => {
  it("operador nao convida", async () => {
    definirAtor("operador", true, "22222222-2222-4222-8222-222222222222");
    const estado = await convidar(
      null,
      formulario({
        nome: "Pessoa Nova",
        email: "pessoa@exemplo.com",
        papel: "leitor",
      }),
    );
    expect(estado?.erro).toContain("Sem permissão");
    expect(mocks.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it("admin inativo nao convida", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: ID_ADMIN } } });
    mocks.perfilAtualSingle.mockResolvedValue({ data: null });
    const estado = await convidar(
      null,
      formulario({
        nome: "Pessoa Nova",
        email: "pessoa@exemplo.com",
        papel: "leitor",
      }),
    );
    expect(estado?.erro).toContain("Sem permissão");
    expect(mocks.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it("rejeita papel invalido sem convidar", async () => {
    const estado = await convidar(
      null,
      formulario({
        nome: "Pessoa Nova",
        email: "pessoa@exemplo.com",
        papel: "root",
      }),
    );
    expect(estado?.erro).toBeDefined();
    expect(mocks.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it("admin convida com papel nos metadados e audita", async () => {
    mocks.inviteUserByEmail.mockResolvedValue({ error: null });
    const estado = await convidar(
      null,
      formulario({
        nome: "Pessoa Nova",
        email: "Pessoa@Exemplo.com",
        papel: "operador",
      }),
    );
    expect(mocks.inviteUserByEmail).toHaveBeenCalledWith(
      "pessoa@exemplo.com",
      {
        redirectTo:
          "https://loja.exemplo:3000/auth/callback?next=/redefinir",
        data: { nome: "Pessoa Nova", papel: "operador" },
      },
    );
    expect(mocks.inserirAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        usuario_id: ID_ADMIN,
        acao: "convidar_usuario",
        entidade: "perfis_usuario",
      }),
    );
    expect(estado?.mensagem).toContain("Convite enviado");
  });
});

describe("definirPapel", () => {
  it("admin nao muda o proprio papel", async () => {
    const estado = await definirPapel(
      null,
      formulario({ id: ID_ADMIN, papel: "leitor" }),
    );
    expect(estado?.erro).toContain("próprio papel");
    expect(mocks.atualizarPerfil).not.toHaveBeenCalled();
  });

  it("admin muda o papel de outro e audita antes/depois", async () => {
    const estado = await definirPapel(
      null,
      formulario({ id: ID_ALVO, papel: "gerente" }),
    );
    expect(mocks.atualizarPerfil).toHaveBeenCalledWith(
      { papel: "gerente" },
      "id",
      ID_ALVO,
    );
    expect(mocks.inserirAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        acao: "definir_papel",
        antes: { papel: "leitor", ativo: true },
        depois: { papel: "gerente" },
      }),
    );
    expect(estado?.mensagem).toBe("Papel atualizado.");
  });
});

describe("definirAtivo", () => {
  it("admin nao muda a propria situacao", async () => {
    const estado = await definirAtivo(
      null,
      formulario({ id: ID_ADMIN, ativo: "false" }),
    );
    expect(estado?.erro).toContain("própria situação");
    expect(mocks.atualizarPerfil).not.toHaveBeenCalled();
  });

  it("admin desativa outro usuario e audita", async () => {
    const estado = await definirAtivo(
      null,
      formulario({ id: ID_ALVO, ativo: "false" }),
    );
    expect(mocks.atualizarPerfil).toHaveBeenCalledWith(
      { ativo: false },
      "id",
      ID_ALVO,
    );
    expect(mocks.inserirAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        acao: "desativar_usuario",
        depois: { ativo: false },
      }),
    );
    expect(estado?.mensagem).toBe("Usuário desativado.");
  });
});
