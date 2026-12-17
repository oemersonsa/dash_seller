// Periodos e comparacoes de calendario (docs/01-produto.md).
// Tudo aqui e data de negocio "AAAA-MM-DD" em America/Sao_Paulo,
// semana comecando na segunda. A aritmetica usa componentes de
// calendario (UTC so como calculadora), sem fuso do runtime.

export type GranularidadePeriodo = "dia" | "semana" | "mes" | "ano";

export type Periodo = {
  inicio: string;
  fim: string;
};

const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;

function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function formatarData(ano: number, mes: number, dia: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${ano}-${pad(mes)}-${pad(dia)}`;
}

function analisarData(iso: string): { ano: number; mes: number; dia: number } {
  if (!FORMATO_DATA.test(iso)) {
    throw new Error(`Data invalida: ${iso}. Esperado AAAA-MM-DD.`);
  }
  const [ano, mes, dia] = iso.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  if (mes < 1 || mes > 12 || dia < 1 || dia > diasNoMes(ano, mes)) {
    throw new Error(`Data inexistente no calendario: ${iso}.`);
  }
  return { ano, mes, dia };
}

export function ehDataIsoValida(iso: string): boolean {
  try {
    analisarData(iso);
    return true;
  } catch {
    return false;
  }
}

function paraUtcMeioDia(iso: string): number {
  const { ano, mes, dia } = analisarData(iso);
  return Date.UTC(ano, mes - 1, dia, 12);
}

export function somarDiasIso(iso: string, dias: number): string {
  const data = new Date(paraUtcMeioDia(iso) + dias * 86400000);
  return formatarData(
    data.getUTCFullYear(),
    data.getUTCMonth() + 1,
    data.getUTCDate(),
  );
}

export function diferencaDiasIso(de: string, ate: string): number {
  return Math.round((paraUtcMeioDia(ate) - paraUtcMeioDia(de)) / 86400000);
}

export function somarAnosComClamp(iso: string, anos: number): string {
  const { ano, mes, dia } = analisarData(iso);
  const novoAno = ano + anos;
  const novoDia = Math.min(dia, diasNoMes(novoAno, mes));
  return formatarData(novoAno, mes, novoDia);
}

// Hoje no fuso de negocio, independente do fuso da maquina/servidor.
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(agora);
  const campo = (tipo: string) =>
    partes.find((parte) => parte.type === tipo)?.value ?? "";
  return `${campo("year")}-${campo("month")}-${campo("day")}`;
}

export function resolverPeriodo(
  granularidade: GranularidadePeriodo,
  referenciaIso: string,
): Periodo {
  const { ano, mes, dia } = analisarData(referenciaIso);
  switch (granularidade) {
    case "dia":
      return { inicio: referenciaIso, fim: referenciaIso };
    case "semana": {
      // Segunda = inicio da semana; getUTCDay: 0 domingo, 1 segunda.
      const diaSemana = new Date(
        Date.UTC(ano, mes - 1, dia, 12),
      ).getUTCDay();
      const ateSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;
      const inicio = somarDiasIso(referenciaIso, ateSegunda);
      return { inicio, fim: somarDiasIso(inicio, 6) };
    }
    case "mes":
      return {
        inicio: formatarData(ano, mes, 1),
        fim: formatarData(ano, mes, diasNoMes(ano, mes)),
      };
    case "ano":
      return {
        inicio: formatarData(ano, 1, 1),
        fim: formatarData(ano, 12, 31),
      };
  }
}

export function periodoPersonalizado(
  inicioIso: string,
  fimIso: string,
): Periodo {
  analisarData(inicioIso);
  analisarData(fimIso);
  if (inicioIso > fimIso) {
    throw new Error("Periodo personalizado com inicio depois do fim.");
  }
  return { inicio: inicioIso, fim: fimIso };
}

// Periodo em andamento e comparado so ate hoje (dias equivalentes).
export function truncarAteHoje(periodo: Periodo, hojeIso: string): Periodo {
  analisarData(hojeIso);
  if (hojeIso >= periodo.inicio && periodo.fim > hojeIso) {
    return { inicio: periodo.inicio, fim: hojeIso };
  }
  return { ...periodo };
}

export function periodoAnterior(
  atual: Periodo,
  granularidade: GranularidadePeriodo | "personalizado",
  hojeIso: string,
): Periodo {
  const efetivo = truncarAteHoje(atual, hojeIso);

  if (granularidade === "personalizado") {
    const duracao = diferencaDiasIso(efetivo.inicio, efetivo.fim);
    const fimAnterior = somarDiasIso(efetivo.inicio, -1);
    return {
      inicio: somarDiasIso(fimAnterior, -duracao),
      fim: fimAnterior,
    };
  }

  const completoAnterior = resolverPeriodo(
    granularidade,
    somarDiasIso(atual.inicio, -1),
  );
  // Periodo encerrado compara com o bloco anterior completo; o
  // truncado (em andamento) compara so os dias equivalentes.
  const completoAtual = resolverPeriodo(granularidade, atual.inicio);
  if (efetivo.fim >= completoAtual.fim) {
    return completoAnterior;
  }
  const duracaoEfetiva = diferencaDiasIso(efetivo.inicio, efetivo.fim);
  const fimAnterior = somarDiasIso(completoAnterior.inicio, duracaoEfetiva);
  return {
    inicio: completoAnterior.inicio,
    // Limita ao fim do periodo anterior (ex.: fevereiro de 28 dias).
    fim: fimAnterior > completoAnterior.fim ? completoAnterior.fim : fimAnterior,
  };
}

// Mesmo periodo um ano antes, preservando a duracao efetiva
// (29/02 vira 28/02 no ano nao bissexto pelo clamp do inicio).
export function periodoAnoAnterior(atual: Periodo, hojeIso: string): Periodo {
  const efetivo = truncarAteHoje(atual, hojeIso);
  const inicioAnoAnterior = somarAnosComClamp(efetivo.inicio, -1);
  const duracaoEfetiva = diferencaDiasIso(efetivo.inicio, efetivo.fim);
  return {
    inicio: inicioAnoAnterior,
    fim: somarDiasIso(inicioAnoAnterior, duracaoEfetiva),
  };
}

// Variacao entre periodos comparados, em pontos-base.
// Base zero nao tem variacao: quem mostra usa "sem base" (01-produto).
export function variacaoBps(atual: number, anterior: number): number | null {
  if (anterior === 0) {
    return null;
  }
  return Math.round(((atual - anterior) / Math.abs(anterior)) * 10000);
}

export function formatarVariacaoBps(bps: number | null): string {
  if (bps === null) {
    return "sem base";
  }
  const percentual = new Intl.NumberFormat("pt-BR", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(Math.abs(bps) / 10000);
  if (bps > 0) return `▲ +${percentual}`;
  if (bps < 0) return `▼ −${percentual}`;
  return `● ${percentual}`;
}

// Variacao da margem percentual e em pontos percentuais, nao em %.
export function formatarVariacaoPontosPercentuais(
  atualBps: number | null,
  anteriorBps: number | null,
): string {
  if (atualBps === null || anteriorBps === null) {
    return "sem base";
  }
  const diferenca = atualBps - anteriorBps;
  const numero = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }).format(Math.abs(diferenca) / 100);
  if (diferenca > 0) return `▲ +${numero} p.p.`;
  if (diferenca < 0) return `▼ −${numero} p.p.`;
  return "● 0 p.p.";
}

export type ComparacaoPeriodos = {
  atual: Periodo;
  anterior: Periodo;
  anoAnterior: Periodo;
};

export function montarComparacao(
  granularidade: GranularidadePeriodo | "personalizado",
  hojeIso: string,
  personalizado?: Periodo,
): ComparacaoPeriodos {
  analisarData(hojeIso);
  let completo: Periodo;
  if (personalizado) {
    completo = periodoPersonalizado(personalizado.inicio, personalizado.fim);
  } else if (granularidade === "personalizado") {
    throw new Error("Informe o periodo personalizado.");
  } else {
    completo = resolverPeriodo(granularidade, hojeIso);
  }
  const atual = truncarAteHoje(completo, hojeIso);
  return {
    atual,
    anterior: periodoAnterior(atual, granularidade, hojeIso),
    anoAnterior: periodoAnoAnterior(atual, hojeIso),
  };
}
