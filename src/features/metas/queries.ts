import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { criarClienteServidor } from "@/lib/supabase/server";

export type MetaListada = {
  id: string;
  mes: string;
  plataformaId: string | null;
  plataformaNome: string | null;
  faturamento: number;
  margem: number | null;
};

export async function listarMetasDoMes(
  mesIso: string,
): Promise<MetaListada[]> {
  const perfil = await buscarPerfilAtual();
  const supabase = await criarClienteServidor();

  if (perfil?.papel === "operador") {
    const { data } = await supabase
      .from("v_metas_operador")
      .select("id, mes, plataforma_id, faturamento, plataformas(nome)")
      .eq("mes", mesIso)
      .order("plataforma_id", { nullsFirst: true });
    return (data ?? []).map((meta) => ({
      id: meta.id,
      mes: meta.mes,
      plataformaId: meta.plataforma_id,
      plataformaNome: meta.plataformas?.nome ?? null,
      faturamento: meta.faturamento,
      margem: null,
    }));
  }

  const { data } = await supabase
    .from("metas")
    .select("id, mes, plataforma_id, faturamento, margem, plataformas(nome)")
    .eq("mes", mesIso)
    .order("plataforma_id", { nullsFirst: true });
  return (data ?? []).map((meta) => ({
    id: meta.id,
    mes: meta.mes,
    plataformaId: meta.plataforma_id,
    plataformaNome: meta.plataformas?.nome ?? null,
    faturamento: meta.faturamento,
    margem: meta.margem,
  }));
}

export async function buscarMetaTotal(
  mesIso: string,
): Promise<MetaListada | null> {
  const metas = await listarMetasDoMes(mesIso);
  return metas.find((meta) => meta.plataformaId === null) ?? null;
}
