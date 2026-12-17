import { diferencaDiasIso, resolverPeriodo } from "./periodos";

// Meta mensal sobre faturamento liquido (e, opcionalmente, margem):
// realizado, % atingido, quanto falta, necessario por dia e projecao
// (realizado / dias cobertos x dias do mes), docs/01-produto.md.

export type MetaCalculada = {
  percentualBps: number | null;
  falta: number;
  necessarioPorDia: number;
  projecao: number;
  diasDecorridos: number;
  diasNoMes: number;
  diasRestantes: number;
};

export function calcularMetaDoMes(entrada: {
  realizado: number;
  meta: number;
  mesIso: string;
  hojeIso: string;
}): MetaCalculada {
  const periodo = resolverPeriodo("mes", entrada.mesIso);
  const diasNoMes = diferencaDiasIso(periodo.inicio, periodo.fim) + 1;

  let diasDecorridos: number;
  if (entrada.hojeIso < periodo.inicio) {
    diasDecorridos = 0;
  } else if (entrada.hojeIso > periodo.fim) {
    diasDecorridos = diasNoMes;
  } else {
    diasDecorridos = diferencaDiasIso(periodo.inicio, entrada.hojeIso) + 1;
  }
  const diasRestantes =
    entrada.hojeIso < periodo.inicio
      ? diasNoMes
      : entrada.hojeIso > periodo.fim
        ? 0
        : diasNoMes - diasDecorridos + 1;

  const falta = Math.max(entrada.meta - entrada.realizado, 0);
  return {
    percentualBps:
      entrada.meta > 0
        ? Math.round((entrada.realizado * 10000) / entrada.meta)
        : null,
    falta,
    necessarioPorDia:
      diasRestantes > 0 ? Math.ceil(falta / diasRestantes) : falta,
    projecao:
      diasDecorridos > 0
        ? Math.round((entrada.realizado * diasNoMes) / diasDecorridos)
        : entrada.realizado,
    diasDecorridos,
    diasNoMes,
    diasRestantes,
  };
}
