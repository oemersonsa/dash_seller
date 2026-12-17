import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  getUser: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  criarClienteServidor: async () => ({
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      resetPasswordForEmail: mocks.resetPasswordForEmail,
      getUser: mocks.getUser,
      updateUser: mocks.updateUser,
    },
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECIONAR:${url}`);
  },
}));

vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ host: "loja.exemplo:3000", "x-forwarded-proto": "https" }),
}));

import { entrar, redefinirSenha, solicitarRecuperacao } from "./actions";

function formulario(valores: Record<string, string>) {
  const formData = new FormData();
  Object.entries(valores).forEach(([chave, valor]) =>
    formData.set(chave, valor),
  );
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("entrar", () => {
  it("rejeita dados invalidos sem chamar o Supabase", async () => {
    const estado = await entrar(
      null,
      formulario({ email: "invalido", senha: "x" }),
    );
    expect(estado?.erro).toContain("válido");
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("retorna erro generico para credenciais invalidas", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const estado = await entrar(
      null,
      formulario({ email: "pessoa@exemplo.com", senha: "errada" }),
    );
    expect(estado?.erro).toContain("E-mail ou senha inválidos");
  });

  it("redireciona para o painel apos login valido", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      entrar(
        null,
        formulario({ email: "pessoa@exemplo.com", senha: "certa" }),
      ),
    ).rejects.toThrow("REDIRECIONAR:/painel");
  });

  it("respeita next interno e ignora next externo", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      entrar(
        null,
        formulario({
          email: "pessoa@exemplo.com",
          senha: "certa",
          next: "/pedidos",
        }),
      ),
    ).rejects.toThrow("REDIRECIONAR:/pedidos");
    await expect(
      entrar(
        null,
        formulario({
          email: "pessoa@exemplo.com",
          senha: "certa",
          next: "//evil.com",
        }),
      ),
    ).rejects.toThrow("REDIRECIONAR:/painel");
  });
});

describe("solicitarRecuperacao", () => {
  it("envia link para o callback e responde generico mesmo com erro do Supabase", async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({
      error: { message: "not registered" },
    });
    const estado = await solicitarRecuperacao(
      null,
      formulario({ email: "pessoa@exemplo.com" }),
    );
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith(
      "pessoa@exemplo.com",
      {
        redirectTo:
          "https://loja.exemplo:3000/auth/callback?next=/redefinir",
      },
    );
    expect(estado?.mensagem).toContain("Se o e-mail estiver cadastrado");
    expect(estado?.erro).toBeUndefined();
  });
});

describe("redefinirSenha", () => {
  it("rejeita sem sessao de recuperacao", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const estado = await redefinirSenha(
      null,
      formulario({ senha: "nova-senha-8", confirmarSenha: "nova-senha-8" }),
    );
    expect(estado?.erro).toContain("expirou");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("rejeita confirmacao diferente", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "1" } } });
    const estado = await redefinirSenha(
      null,
      formulario({ senha: "nova-senha-8", confirmarSenha: "outra-senha-8" }),
    );
    expect(estado?.erro).toBe("As senhas não conferem.");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("atualiza a senha e redireciona para o painel", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "1" } } });
    mocks.updateUser.mockResolvedValue({ error: null });
    await expect(
      redefinirSenha(
        null,
        formulario({ senha: "nova-senha-8", confirmarSenha: "nova-senha-8" }),
      ),
    ).rejects.toThrow("REDIRECIONAR:/painel");
    expect(mocks.updateUser).toHaveBeenCalledWith({
      password: "nova-senha-8",
    });
  });
});
