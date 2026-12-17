import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn() }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: mocks.getUser },
  }),
}));

process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "chave-teste";

import { atualizarSessao } from "./sessao";

function requisicao(caminho: string, metodo = "GET") {
  return new NextRequest(`http://localhost:3000${caminho}`, { method: metodo });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("atualizarSessao (proxy)", () => {
  it("sem sessao, redireciona area protegida para login com next", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const resposta = await atualizarSessao(requisicao("/painel"));
    expect(resposta.status).toBe(307);
    expect(resposta.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fpainel",
    );
  });

  it("sem sessao, deixa passar paginas publicas e o callback", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    expect((await atualizarSessao(requisicao("/login"))).status).toBe(200);
    expect(
      (await atualizarSessao(requisicao("/auth/callback?code=abc"))).status,
    ).toBe(200);
  });

  it("com sessao, redireciona login e raiz para o painel", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "1" } } });
    const doLogin = await atualizarSessao(requisicao("/login"));
    expect(doLogin.headers.get("location")).toBe(
      "http://localhost:3000/painel",
    );
    const daRaiz = await atualizarSessao(requisicao("/"));
    expect(daRaiz.headers.get("location")).toBe(
      "http://localhost:3000/painel",
    );
  });

  it("com sessao, deixa passar area protegida e a pagina de redefinir", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "1" } } });
    expect((await atualizarSessao(requisicao("/pedidos"))).status).toBe(200);
    expect((await atualizarSessao(requisicao("/redefinir"))).status).toBe(200);
  });

  it("com sessao, /login com erro sem-perfil nao redireciona (conta bloqueada)", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "1" } } });
    const resposta = await atualizarSessao(
      requisicao("/login?erro=sem-perfil"),
    );
    expect(resposta.status).toBe(200);
  });

  it("nao redireciona POST de signout sem sessao", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const resposta = await atualizarSessao(
      requisicao("/auth/signout", "POST"),
    );
    expect(resposta.status).toBe(200);
  });
});
