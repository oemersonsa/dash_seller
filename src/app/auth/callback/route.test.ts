import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({
  criarClienteServidor: async () => ({
    auth: { exchangeCodeForSession: mocks.exchangeCodeForSession },
  }),
}));

import { GET } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /auth/callback", () => {
  it("troca o codigo e redireciona para next interno", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: null });
    const resposta = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=abc&next=/redefinir",
      ),
    );
    expect(mocks.exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(resposta.headers.get("location")).toBe(
      "http://localhost:3000/redefinir",
    );
  });

  it("sem codigo, volta para login com erro", async () => {
    const resposta = await GET(
      new NextRequest("http://localhost:3000/auth/callback"),
    );
    expect(resposta.headers.get("location")).toBe(
      "http://localhost:3000/login?erro=link-invalido",
    );
    expect(mocks.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("com erro na troca, volta para login com erro", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({
      error: { message: "invalid code" },
    });
    const resposta = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=ruim"),
    );
    expect(resposta.headers.get("location")).toBe(
      "http://localhost:3000/login?erro=link-invalido",
    );
  });

  it("ignora next externo e usa o painel", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: null });
    const resposta = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=abc&next=//evil.com",
      ),
    );
    expect(resposta.headers.get("location")).toBe(
      "http://localhost:3000/painel",
    );
  });
});
