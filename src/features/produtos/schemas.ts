import { z } from "zod";
import {
  converterPercentualParaBps,
  converterReaisParaCentavos,
} from "@/domain/dinheiro";

function textoCurto(rotulo: string, maximo: number) {
  return z
    .string({ error: `Informe ${rotulo}.` })
    .trim()
    .min(1, { error: `Informe ${rotulo}.` })
    .max(maximo, { error: `${rotulo} é longo demais.` });
}

function reaisObrigatorio() {
  return z.string().transform((valor, ctx) => {
    const centavos = converterReaisParaCentavos(valor);
    if (centavos === null) {
      ctx.addIssue({
        code: "custom",
        message: "Informe o valor em reais, por exemplo 12,34.",
      });
      return z.NEVER;
    }
    return centavos;
  });
}

function reaisOpcional() {
  return z.string().transform((valor, ctx) => {
    if (valor.trim() === "") {
      return 0;
    }
    const centavos = converterReaisParaCentavos(valor);
    if (centavos === null) {
      ctx.addIssue({
        code: "custom",
        message: "Informe o valor em reais, por exemplo 12,34.",
      });
      return z.NEVER;
    }
    return centavos;
  });
}

const dataVigencia = z.iso.date({ error: "Informe uma data válida." });

export const criarPlataformaSchema = z.object({
  nome: textoCurto("o nome da plataforma", 120),
  slug: z
    .string({ error: "Informe o slug." })
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
      error: "Use só letras minúsculas, números e hífens no slug.",
    }),
});

export const criarLojaSchema = z.object({
  plataformaId: z.uuid({ error: "Escolha a plataforma." }),
  nome: textoCurto("o nome da loja", 120),
});

export const criarProdutoSchema = z.object({
  skuInterno: textoCurto("o SKU interno", 60),
  nome: textoCurto("o nome do produto", 160),
});

export const alternarAtivoSchema = z.object({
  id: z.uuid({ error: "Registro inválido." }),
  ativo: z
    .string({ error: "Informe a situação." })
    .transform((valor) => valor === "true"),
});

export const vincularSkuSchema = z.object({
  lojaId: z.uuid({ error: "Escolha a loja." }),
  skuExterno: textoCurto("o SKU externo", 120),
  produtoId: z.uuid({ error: "Escolha o produto." }),
});

export const adicionarCustoSchema = z.object({
  produtoId: z.uuid({ error: "Escolha o produto." }),
  custo: reaisObrigatorio(),
  embalagem: reaisOpcional(),
  vigenteDesde: dataVigencia,
});

export const adicionarImpostoSchema = z.object({
  aliquotaBps: z.string().transform((valor, ctx) => {
    const bps = converterPercentualParaBps(valor);
    if (bps === null) {
      ctx.addIssue({
        code: "custom",
        message: "Informe a alíquota em percentual, por exemplo 6,5.",
      });
      return z.NEVER;
    }
    return bps;
  }),
  vigenteDesde: dataVigencia,
});
