import { beforeEach, describe, expect, it, vi } from "vitest";

const ID_ADMIN = "11111111-1111-4111-8111-111111111111";
const ID_META = "44444444-4444-4444-8444-444444444444";

const mocks = vi.hoisted(() => ({
  exigirPapel: vi.fn(),
  auditar: vi.fn(async () => {}),
  existenteSingle: vi.fn(),
  salvarSingle: vi.fn(),
  insercoes: [] as unknown[],
  atualizacoes: [] as unknown[],
  chamadasFrom: 0,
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
    from: () => {
      mocks.chamadasFrom += 1;
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({ single: mocks.existenteSingle }),
            is: () => ({ single: mocks.existenteSingle }),
          }),
        }),
        insert: (valores: unknown) => {
          mocks.insercoes.push(valores);
          return {
            select: () => ({ single: mocks.salvarSingle }),
          };
        },
        update: (valores: unknown) => {
          mocks.atualizacoes.push(valores);
          return {
            eq: () => ({
              select: () => ({ single: mocks.salvarSingle }),
            }),
          };
        },
      };
    },
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { definirMeta } from "./actions";

function formulario(valores: Record<string, string>) {
  const formData = new FormData();
  Object.entries(valores).forEach(([chave, valor]) =>
    formData.set(chave, valor),
  );
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.insercoes.length = 0;
  mocks.atualizacoes.length = 0;
  mocks.chamadasFrom = 0;
  mocks.exigirPapel.mockResolvedValue({
    usuarioId: ID_ADMIN,
    papel: "admin",
    ativo: true,
  });
  mocks.existenteSingle.mockResolvedValue({ data: null, error: null });
  mocks.salvarSingle.mockResolvedValue({ data: { id: ID_META }, error: null });
});

describe("definirMeta", () => {
  it("sem papel de gestor nao salva", async () => {
    mocks.exigirPapel.mockResolvedValue(null);
    const estado = await definirMeta(
      null,
      formulario({
        mes: "2026-12-01",
        plataformaId: "",
        faturamento: "10000,00",
        margem: "",
      }),
    );
    expect(estado?.erro).toContain("Sem permissão");
    expect(mocks.chamadasFrom).toBe(0);
  });

  it("cria a meta total convertendo reais para centavos", async () => {
    const estado = await definirMeta(
      null,
      formulario({
        mes: "2026-12-01",
        plataformaId: "",
        faturamento: "10000,00",
        margem: "2000,00",
      }),
    );
    expect(mocks.insercoes).toEqual([
      {
        mes: "2026-12-01",
        plataforma_id: null,
        faturamento: 1000000,
        margem: 200000,
      },
    ]);
    expect(mocks.auditar).toHaveBeenCalledWith(
      ID_ADMIN,
      "criar_meta",
      "metas",
      null,
      expect.objectContaining({ faturamento: "1000000" }),
    );
    expect(estado?.mensagem).toBe("Meta salva.");
  });

  it("atualiza quando a meta do escopo ja existe", async () => {
    mocks.existenteSingle.mockResolvedValue({
      data: { id: ID_META },
      error: null,
    });
    const estado = await definirMeta(
      null,
      formulario({
        mes: "2026-12-01",
        plataformaId: "",
        faturamento: "12000,00",
        margem: "",
      }),
    );
    expect(mocks.atualizacoes).toEqual([{ faturamento: 1200000, margem: null }]);
    expect(mocks.insercoes).toHaveLength(0);
    expect(estado?.mensagem).toBe("Meta salva.");
  });

  it("rejeita mes fora do dia 1", async () => {
    const estado = await definirMeta(
      null,
      formulario({
        mes: "2026-12-02",
        plataformaId: "",
        faturamento: "10000,00",
        margem: "",
      }),
    );
    expect(estado?.erro).toBeDefined();
    expect(mocks.insercoes).toHaveLength(0);
  });
});
