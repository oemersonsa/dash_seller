import { z } from "zod";
import { statusPedido, tiposLancamento } from "@/domain/status";

const pedidoCanonicoSchema = z.object({
  numero_externo: z.string().trim().min(1).max(120),
  data_venda: z.iso.datetime({ offset: true }),
  status: z.enum(statusPedido),
  imposto_bps: z.number().int().min(0).max(10000).nullable(),
  qualidade: z.string().trim().max(120).nullable(),
});

const itemCanonicoSchema = z.object({
  chave_item: z.string().trim().min(1).max(300),
  produto_id: z.uuid().nullable(),
  sku_externo: z.string().trim().min(1).max(300),
  quantidade: z.number().int().positive(),
  preco_unit: z.number().int().nonnegative(),
  custo_unit: z.number().int().nonnegative().nullable(),
  embalagem_unit: z.number().int().nonnegative().nullable(),
});

const lancamentoCanonicoSchema = z.object({
  tipo: z.enum(tiposLancamento),
  valor: z.number().int(),
  data: z.iso.date(),
  origem: z.string().trim().min(1).max(120),
  chave_origem: z.string().trim().min(1).max(300),
});

const registroCanonicoSchema = z.object({
  numero: z.number().int().min(2),
  pedido: pedidoCanonicoSchema,
  itens: z.array(itemCanonicoSchema).min(1),
  lancamentos: z.array(lancamentoCanonicoSchema),
});

export const linhaImportacaoSchema = z.union([
  z.object({
    numero: z.number().int().min(2),
    erro: z.string().trim().min(1).max(500),
  }),
  registroCanonicoSchema,
]);

export type LinhaValidada = z.infer<typeof linhaImportacaoSchema>;

export const criarPrevisualizacaoSchema = z.object({
  lojaId: z.uuid({ error: "Escolha a loja." }),
  relatorio: z.enum(["vendas", "financeiro", "devolucoes"]),
  arquivoHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/, { error: "Resumo do arquivo inválido." }),
  nomeArquivo: z
    .string()
    .trim()
    .min(1, { error: "Arquivo sem nome." })
    .max(255),
  linhas: z.array(linhaImportacaoSchema).min(1),
});

export const acaoImportacaoSchema = z.object({
  importacaoId: z.uuid({ error: "Importação inválida." }),
});

