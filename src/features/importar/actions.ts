"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/auth/perfil";
import { registrarAuditoria } from "@/lib/auditoria";
import type { Json } from "@/lib/supabase/database.types";
import { criarClienteServidor } from "@/lib/supabase/server";
import {
  acaoImportacaoSchema,
  criarPrevisualizacaoSchema,
  type LinhaValidada,
} from "./schemas";

export type ContagensImportacao = {
  total: number;
  novos: number;
  atualizados: number;
  iguais: number;
  erros: number;
};

export type LinhaPreview = {
  numero: number;
  resultado: string;
  erro: string | null;
  numeroExterno: string;
};

export type ResultadoAcao<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: string };

const TAMANHO_LOTE = 500;

function lerContagens(valor: unknown): ContagensImportacao {
  const bruto = (valor ?? {}) as Record<string, unknown>;
  const numero = (chave: string) => {
    const n = bruto[chave];
    return typeof n === "number" ? n : 0;
  };
  return {
    total: numero("total"),
    novos: numero("novos"),
    atualizados: numero("atualizados"),
    iguais: numero("iguais"),
    erros: numero("erros"),
  };
}

function numeroExternoDe(dados: unknown): string {
  if (typeof dados !== "object" || dados === null) return "";
  const pedido = (dados as Record<string, unknown>)["pedido"];
  if (typeof pedido !== "object" || pedido === null) return "";
  const numero = (pedido as Record<string, unknown>)["numero_externo"];
  return typeof numero === "string" ? numero : "";
}

async function enriquecerProdutos(
  linhas: LinhaValidada[],
  lojaId: string,
): Promise<LinhaValidada[]> {
  const supabase = await criarClienteServidor();
  const { data: vinculos } = await supabase
    .from("skus_plataforma")
    .select("sku_externo, produto_id")
    .eq("loja_id", lojaId);
  const produtoPorSku = new Map(
    (vinculos ?? []).map((v) => [v.sku_externo, v.produto_id]),
  );

  // Fallback pelo modelo: padrao Modelo-Cor-Tamanho (VC-AZM-M) resolve
  // pelo sku_interno completo ou pelo trecho antes do primeiro traco.
  const skusExternos = [
    ...new Set(
      linhas.flatMap((linha) =>
        "erro" in linha ? [] : linha.itens.map((item) => item.sku_externo),
      ),
    ),
  ];
  const chavesInternas = [
    ...new Set(
      skusExternos.flatMap((sku) => [sku, sku.split("-")[0] ?? sku]),
    ),
  ];
  const { data: produtosInternos } =
    chavesInternas.length > 0
      ? await supabase
          .from("produtos")
          .select("id, sku_interno")
          .in("sku_interno", chavesInternas)
      : { data: [] };
  const produtoPorInterno = new Map(
    (produtosInternos ?? []).map((p) => [p.sku_interno.toUpperCase(), p.id]),
  );

  return linhas.map((linha) => {
    if ("erro" in linha) return linha;
    return {
      ...linha,
      itens: linha.itens.map((item) => ({
        ...item,
        produto_id:
          produtoPorSku.get(item.sku_externo) ??
          produtoPorInterno.get(item.sku_externo.toUpperCase()) ??
          produtoPorInterno.get(
            (item.sku_externo.split("-")[0] ?? item.sku_externo).toUpperCase(),
          ) ??
          null,
      })),
    };
  });
}

export async function criarPrevisualizacao(
  entrada: unknown,
): Promise<
  ResultadoAcao<{
    importacaoId: string;
    contagens: ContagensImportacao;
    linhas: LinhaPreview[];
  }>
> {
  const solicitante = await exigirPapel("admin", "gerente", "operador");
  if (!solicitante) {
    return { ok: false, erro: "Sem permissão: seu perfil não importa planilhas." };
  }

  const parsed = criarPrevisualizacaoSchema.safeParse(entrada);
  if (!parsed.success) {
    return {
      ok: false,
      erro:
        parsed.error.issues[0]?.message ??
        "Dados da importação inválidos.",
    };
  }

  const { lojaId, relatorio, arquivoHash, nomeArquivo } = parsed.data;
  const linhas = await enriquecerProdutos(parsed.data.linhas, lojaId);
  const supabase = await criarClienteServidor();

  let importacaoId: string | null = null;
  let contagens = lerContagens(null);
  for (let inicio = 0; inicio < linhas.length; inicio += TAMANHO_LOTE) {
    const lote = linhas.slice(inicio, inicio + TAMANHO_LOTE);
    const { data, error } = await supabase.rpc("criar_previsualizacao", {
      p_loja_id: lojaId,
      p_relatorio: relatorio,
      p_arquivo_hash: arquivoHash,
      p_arquivo_nome: nomeArquivo,
      p_linhas: lote as unknown as Json,
      p_importacao_id: importacaoId ?? undefined,
    });
    if (error) {
      console.error("Erro ao preparar prévia", { mensagem: error.message });
      return {
        ok: false,
        erro: "Não foi possível preparar a prévia. Tente de novo.",
      };
    }
    const retorno = data as unknown as Record<string, unknown>;
    importacaoId = String(retorno["importacao_id"]);
    contagens = lerContagens(retorno["contagens"]);
  }

  if (!importacaoId) {
    return { ok: false, erro: "Nenhuma linha para importar." };
  }

  const { data: linhasDb } = await supabase
    .from("importacao_linhas")
    .select("numero, resultado, erro, dados_canonicos")
    .eq("importacao_id", importacaoId)
    .order("numero");

  return {
    ok: true,
    dados: {
      importacaoId,
      contagens,
      linhas: (linhasDb ?? []).map((linha) => ({
        numero: linha.numero,
        resultado: linha.resultado,
        erro: linha.erro,
        numeroExterno: numeroExternoDe(linha.dados_canonicos),
      })),
    },
  };
}

export async function confirmarImportacao(
  entrada: unknown,
): Promise<ResultadoAcao<{ aplicados: number }>> {
  const solicitante = await exigirPapel("admin", "gerente", "operador");
  if (!solicitante) {
    return { ok: false, erro: "Sem permissão: seu perfil não importa planilhas." };
  }

  const parsed = acaoImportacaoSchema.safeParse(entrada);
  if (!parsed.success) {
    return { ok: false, erro: "Importação inválida." };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("confirmar_importacao", {
    p_importacao_id: parsed.data.importacaoId,
  });
  if (error) {
    console.error("Erro ao confirmar importação", {
      mensagem: error.message,
    });
    return {
      ok: false,
      erro: "Não foi possível confirmar a importação. Nada foi gravado.",
    };
  }

  const retorno = data as unknown as Record<string, unknown>;
  const aplicados =
    typeof retorno["aplicados"] === "number" ? retorno["aplicados"] : 0;

  await registrarAuditoria(
    solicitante.usuarioId,
    "confirmar_importacao",
    "importacoes",
    null,
    {
      importacao_id: parsed.data.importacaoId,
      aplicados: String(aplicados),
    },
  );
  revalidatePath("/importar");
  return { ok: true, dados: { aplicados } };
}

export async function desfazerImportacao(
  entrada: unknown,
): Promise<ResultadoAcao<{ desfeitos: number }>> {
  const solicitante = await exigirPapel("admin", "gerente", "operador");
  if (!solicitante) {
    return { ok: false, erro: "Sem permissão: seu perfil não importa planilhas." };
  }

  const parsed = acaoImportacaoSchema.safeParse(entrada);
  if (!parsed.success) {
    return { ok: false, erro: "Importação inválida." };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("desfazer_importacao", {
    p_importacao_id: parsed.data.importacaoId,
  });
  if (error) {
    console.error("Erro ao desfazer importação", { mensagem: error.message });
    return {
      ok: false,
      erro: "Não foi possível desfazer a importação. Tente de novo.",
    };
  }

  const retorno = data as unknown as Record<string, unknown>;
  const desfeitos =
    typeof retorno["desfeitos"] === "number" ? retorno["desfeitos"] : 0;

  await registrarAuditoria(
    solicitante.usuarioId,
    "desfazer_importacao",
    "importacoes",
    { importacao_id: parsed.data.importacaoId },
    { desfeitos: String(desfeitos) },
  );
  revalidatePath("/importar");
  return { ok: true, dados: { desfeitos } };
}
