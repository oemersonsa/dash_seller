import { z } from "zod";

export const acaoFechamentoSchema = z.object({
  mes: z
    .iso.date({ error: "Informe o mês do fechamento." })
    .refine((valor) => valor.endsWith("-01"), {
      error: "O fechamento é mensal: use o primeiro dia do mês.",
    }),
  plataformaId: z
    .union([z.literal(""), z.uuid()])
    .transform((valor) => (valor === "" ? null : valor)),
});
