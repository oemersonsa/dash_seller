import { z } from "zod";

export const resolverPendenciaSchema = z.object({
  pendenciaId: z.uuid({ error: "Pendência inválida." }),
  decisao: z
    .enum(["manter_atual", "aceitar_importado"], {
      error: "Decisão inválida.",
    })
    .optional(),
});
