import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";

const porPlataformaSchema = z.object({
  plataforma_id: z.uuid(),
  plataforma_nome: z.string(),
  faturamento_liquido: z.number().int(),
  margem: z.number().int().nullable(),
  pedidos: z.number().int(),
  dados_ate: z.iso.date().nullable(),
});

const resumoSchema = z.object({
  faturamento_bruto: z.number().int(),
  faturamento_liquido: z.number().int(),
  margem: z.number().int().nullable(),
  margem_pct_bps: z.number().int().nullable(),
  pedidos: z.number().int(),
  unidades: z.number().int(),
  ticket_medio: z.number().int().nullable(),
  cancelamentos: z.number().int(),
  devolucoes: z.number().int(),
  pedidos_prejuizo: z.number().int(),
  por_plataforma: z.array(porPlataformaSchema),
});

export type ResumoPeriodo = z.infer<typeof resumoSchema>;
export type PorPlataforma = z.infer<typeof porPlataformaSchema>;

const resumoVazio: ResumoPeriodo = {
  faturamento_bruto: 0,
  faturamento_liquido: 0,
  margem: null,
  margem_pct_bps: null,
  pedidos: 0,
  unidades: 0,
  ticket_medio: null,
  cancelamentos: 0,
  devolucoes: 0,
  pedidos_prejuizo: 0,
  por_plataforma: [],
};

export async function buscarResumoPeriodo(entrada: {
  inicio: string;
  fimExclusivo: string;
  lojas: string[] | null;
}): Promise<ResumoPeriodo> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("resumo_periodo", {
    p_inicio: entrada.inicio,
    p_fim: entrada.fimExclusivo,
    p_lojas: entrada.lojas ?? undefined,
  });
  if (error) {
    console.error("Erro ao buscar resumo do período", {
      mensagem: error.message,
    });
    return resumoVazio;
  }
  const parsed = resumoSchema.safeParse(data);
  if (!parsed.success) {
    console.error("Resposta inesperada de resumo_periodo", {
      issues: parsed.error.issues.length,
    });
    return resumoVazio;
  }
  return parsed.data;
}

const pontoSerieSchema = z.object({
  rotulo: z.iso.date(),
  atual_liquido: z.number().int(),
  atual_margem: z.number().int().nullable(),
  anterior_liquido: z.number().int(),
  anterior_margem: z.number().int().nullable(),
});

export type PontoSerie = z.infer<typeof pontoSerieSchema>;

export async function buscarSeriePeriodo(entrada: {
  inicio: string;
  fimExclusivo: string;
  granularidade: "dia" | "semana" | "mes";
  lojas: string[] | null;
}): Promise<PontoSerie[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("serie_periodo", {
    p_inicio: entrada.inicio,
    p_fim: entrada.fimExclusivo,
    p_granularidade: entrada.granularidade,
    p_lojas: entrada.lojas ?? undefined,
  });
  if (error) {
    console.error("Erro ao buscar série do período", {
      mensagem: error.message,
    });
    return [];
  }
  const parsed = z.array(pontoSerieSchema).safeParse(data);
  if (!parsed.success) {
    console.error("Resposta inesperada de serie_periodo", {
      issues: parsed.error.issues.length,
    });
    return [];
  }
  return parsed.data;
}
