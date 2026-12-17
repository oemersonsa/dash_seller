import { z } from "zod";
import { converterReaisParaCentavos } from "@/domain/dinheiro";

function reaisObrigatorio(mensagem: string) {
  return z.string().transform((valor, ctx) => {
    const centavos = converterReaisParaCentavos(valor);
    if (centavos === null) {
      ctx.addIssue({ code: "custom", message: mensagem });
      return z.NEVER;
    }
    return centavos;
  });
}

function reaisOpcional() {
  return z.string().transform((valor, ctx) => {
    if (valor.trim() === "") {
      return null;
    }
    const centavos = converterReaisParaCentavos(valor);
    if (centavos === null) {
      ctx.addIssue({
        code: "custom",
        message: "Informe a meta de margem em reais, por exemplo 2000,00.",
      });
      return z.NEVER;
    }
    return centavos;
  });
}

export const definirMetaSchema = z.object({
  mes: z
    .iso.date({ error: "Informe o mês da meta." })
    .refine((valor) => valor.endsWith("-01"), {
      error: "A meta é mensal: use o primeiro dia do mês.",
    }),
  plataformaId: z
    .union([z.literal(""), z.uuid()])
    .transform((valor) => (valor === "" ? null : valor)),
  faturamento: reaisObrigatorio(
    "Informe a meta de faturamento em reais, por exemplo 10000,00.",
  ),
  margem: reaisOpcional(),
});
