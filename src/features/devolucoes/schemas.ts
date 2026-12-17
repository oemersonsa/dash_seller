import { z } from "zod";

export const registrarDevolucaoSchema = z.object({
  pedidoId: z.uuid({ error: "Escolha o pedido." }),
  itemId: z.uuid({ error: "Escolha o item." }),
  quantidade: z.coerce
    .number({ error: "Informe a quantidade." })
    .int({ error: "A quantidade deve ser inteira." })
    .positive({ error: "A quantidade deve ser pelo menos 1." }),
  dataAbertura: z.iso.date({ error: "Informe a data de abertura." }),
  motivo: z
    .string({ error: "Informe o motivo." })
    .trim()
    .min(1, { error: "Informe o motivo." })
    .max(500, { error: "O motivo é longo demais." }),
});

export const concluirDevolucaoSchema = z.object({
  devolucaoId: z.uuid({ error: "Devolução inválida." }),
  dataConclusao: z.iso.date({ error: "Informe a data de conclusão." }),
  condicao: z.enum(["revendavel", "perda"], {
    error: "Escolha a condição do produto.",
  }),
});

export const registrarCancelamentoSchema = z.object({
  pedidoId: z.uuid({ error: "Escolha o pedido." }),
  data: z.iso.date({ error: "Informe a data do cancelamento." }),
  motivo: z
    .string({ error: "Informe o motivo." })
    .trim()
    .min(1, { error: "Informe o motivo." })
    .max(500, { error: "O motivo é longo demais." }),
});
