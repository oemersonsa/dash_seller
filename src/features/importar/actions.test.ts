import { beforeEach, describe, expect, it, vi } from "vitest";

const ID_ADMIN = "11111111-1111-4111-8111-111111111111";
const ID_LOJA = "22222222-2222-4222-8222-222222222222";
const ID_PRODUTO = "33333333-3333-4333-8333-333333333333";
const ID_IMPORTACAO = "44444444-4444-4444-8444-444444444444";

const mocks = vi.hoisted(() => ({
  exigirPapel: vi.fn(),
  auditar: vi.fn(async () => {}),
  rpc: vi.fn(),
  dadosPorTabela: {} as Record<string, unknown>,
  chamadasRpc: [] as { nome: string; params: unknown }[],
}));

function criarBuilder(tabela: string) {
  const resultado = Promise.resolve(
    mocks.dadosPorTabela[tabela] ?? { data: [], error: null },
  );
  return Object.assign(resultado, {
    select: () => criarBuilder(tabela),
    eq: () => criarBuilder(tabela),
    in: () => criarBuilder(tabela),
    order: () => criarBuilder(tabela),
  });
}

vi.mock("@/lib/auth/perfil", () => ({
  exigirPapel: mocks.exigirPapel,
  buscarPerfilAtual: mocks.exigirPapel,
}));

vi.mock("@/lib/auditoria", () => ({
  registrarAuditoria: mocks.auditar,
}));

vi.mock("@/lib/supabase/server", () => ({
  criarClienteServidor: async () => ({
    rpc: (nome: string, params: unknown) => {
      mocks.chamadasRpc.push({ nome, params });
      return mocks.rpc(nome, params);
    },
    from: (tabela: string) => criarBuilder(tabela),
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { confirmarImportacao, criarPrevisualizacao } from "./actions";

function linhaValida(skuExterno = "CANECA-AZ") {
  return {
    numero: 7,
    pedido: {
      numero_externo: "2000000001",
      data_venda: "2026-11-30T23:33:00-03:00",
      status: "entregue",
      imposto_bps: null,
      qualidade: null,
    },
    itens: [
      {
        chave_item: `${skuExterno}|MLB123`,
        produto_id: null,
        sku_externo: skuExterno,
        quantidade: 1,
        preco_unit: 10000,
        custo_unit: null,
        embalagem_unit: null,
      },
    ],
    lancamentos: [],
  };
}

function entrada(linhas: unknown[]) {
  return {
    lojaId: ID_LOJA,
    relatorio: "vendas",
    arquivoHash: "a".repeat(64),
    nomeArquivo: "vendas.xlsx",
    linhas,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.chamadasRpc.length = 0;
  mocks.dadosPorTabela = {
    skus_plataforma: {
      data: [{ sku_externo: "CANECA-AZ", produto_id: ID_PRODUTO }],
      error: null,
    },
    importacao_linhas: {
      data: [
        {
          numero: 7,
          resultado: "novo",
          erro: null,
          dados_canonicos: { pedido: { numero_externo: "2000000001" } },
        },
      ],
      error: null,
    },
  };
  mocks.exigirPapel.mockResolvedValue({
    usuarioId: ID_ADMIN,
    papel: "admin",
    ativo: true,
  });
  mocks.rpc.mockResolvedValue({
    data: {
      importacao_id: ID_IMPORTACAO,
      contagens: { total: 1, novos: 1, atualizados: 0, iguais: 0, erros: 0 },
    },
    error: null,
  });
});

describe("criarPrevisualizacao", () => {
  it("leitor nao prepara previa", async () => {
    mocks.exigirPapel.mockResolvedValue(null);
    const resultado = await criarPrevisualizacao(entrada([linhaValida()]));
    expect(resultado.ok).toBe(false);
    expect(mocks.chamadasRpc).toHaveLength(0);
  });

  it("enriquece produto_id pelo SKU da loja e chama a previa", async () => {
    const resultado = await criarPrevisualizacao(
      entrada([linhaValida(), linhaValida("DESCONHECIDO")]),
    );
    expect(resultado.ok).toBe(true);
    const params = mocks.chamadasRpc[0]?.params as {
      p_linhas: { itens: { produto_id: string | null }[] }[];
    };
    expect(params.p_linhas[0]?.itens[0]?.produto_id).toBe(ID_PRODUTO);
    expect(params.p_linhas[1]?.itens[0]?.produto_id).toBeNull();
    if (resultado.ok) {
      expect(resultado.dados.importacaoId).toBe(ID_IMPORTACAO);
    }
  });

  it("cai para o modelo antes do primeiro traco quando nao ha vinculo exato", async () => {
    mocks.dadosPorTabela["produtos"] = {
      data: [{ id: ID_PRODUTO, sku_interno: "VC" }],
      error: null,
    };
    const resultado = await criarPrevisualizacao(
      entrada([linhaValida("VC-AZM-M")]),
    );
    expect(resultado.ok).toBe(true);
    const params = mocks.chamadasRpc[0]?.params as {
      p_linhas: { itens: { produto_id: string | null }[] }[];
    };
    expect(params.p_linhas[0]?.itens[0]?.produto_id).toBe(ID_PRODUTO);
  });

  it("envia as linhas em blocos de 500", async () => {
    const muitas = Array.from({ length: 501 }, (_, i) => ({
      numero: i + 2,
      erro: "erro qualquer",
    }));
    mocks.dadosPorTabela["importacao_linhas"] = { data: [], error: null };
    const resultado = await criarPrevisualizacao(entrada(muitas));
    expect(resultado.ok).toBe(true);
    expect(mocks.chamadasRpc).toHaveLength(2);
    const segunda = mocks.chamadasRpc[1]?.params as {
      p_linhas: unknown[];
      p_importacao_id: string;
    };
    expect(segunda.p_linhas).toHaveLength(1);
    expect(segunda.p_importacao_id).toBe(ID_IMPORTACAO);
  });
});

describe("confirmarImportacao", () => {
  it("confirma via RPC e audita", async () => {
    mocks.rpc.mockResolvedValue({
      data: { importacao_id: ID_IMPORTACAO, aplicados: 1 },
      error: null,
    });
    const resultado = await confirmarImportacao({
      importacaoId: ID_IMPORTACAO,
    });
    expect(resultado.ok).toBe(true);
    expect(mocks.auditar).toHaveBeenCalledWith(
      ID_ADMIN,
      "confirmar_importacao",
      "importacoes",
      null,
      expect.objectContaining({ aplicados: "1" }),
    );
  });
});
