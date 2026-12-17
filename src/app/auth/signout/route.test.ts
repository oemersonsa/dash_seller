import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signOut: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({
  criarClienteServidor: async () => ({
    auth: { signOut: mocks.signOut },
  }),
}));

import { POST } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /auth/signout", () => {
  it("encerra a sessao e redireciona para o login", async () => {
    mocks.signOut.mockResolvedValue({ error: null });
    const resposta = await POST(new Request("http://localhost:3000/auth/signout", { method: "POST" }));
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(resposta.headers.get("location")).toBe(
      "http://localhost:3000/login",
    );
  });
});
