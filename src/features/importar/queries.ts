import { criarClienteServidor } from "@/lib/supabase/server";

export type ImportacaoRecente = {
  id: string;
  lojaNome: string;
  plataformaNome: string;
  relatorio: string;
  nomeArquivo: string;
  status: string;
  aplicadoEm: string | null;
  criadoEm: string;
};

export async function listarUltimasImportacoes(): Promise<
  ImportacaoRecente[]
> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("importacoes")
    .select(
      "id, relatorio, nome_arquivo, status, aplicado_em, criado_em, lojas(nome, plataformas(nome))",
    )
    .order("criado_em", { ascending: false })
    .limit(10);

  return (data ?? []).map((importacao) => ({
    id: importacao.id,
    lojaNome: importacao.lojas?.nome ?? "",
    plataformaNome: importacao.lojas?.plataformas?.nome ?? "",
    relatorio: importacao.relatorio,
    nomeArquivo: importacao.nome_arquivo,
    status: importacao.status,
    aplicadoEm: importacao.aplicado_em,
    criadoEm: importacao.criado_em,
  }));
}
