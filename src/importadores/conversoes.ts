import { converterReaisParaCentavos } from "@/domain/dinheiro";

// Conversoes genericas de celulas de planilha para os adaptadores.
// Dinheiro chega como numero (reais), texto "1.234,56", texto
// "123.45" ou "BRL 367,49" conforme a plataforma.

export function textoCelula(valor: unknown): string {
  if (typeof valor === "string") return valor.trim();
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return String(valor);
  }
  return "";
}

export function paraCentavosGenerico(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return Math.round(valor * 100);
  }
  if (typeof valor !== "string") {
    return null;
  }
  const limpo = valor.trim().replace(/BRL|R\$/gi, "").trim();
  if (limpo === "") return null;
  if (limpo.includes(",")) {
    return converterReaisParaCentavos(limpo);
  }
  if (/^-?\d+(\.\d+)?$/.test(limpo)) {
    return Math.round(Number(limpo) * 100);
  }
  return null;
}

// Magnitude em centavos: muitas plataformas reportam custo/taxa como
// valor positivo; o sinal do lancamento e nosso.
export function paraMagnitudeCentavos(valor: unknown): number | null {
  const centavos = paraCentavosGenerico(valor);
  return centavos === null ? null : Math.abs(centavos);
}

export function paraInteiroGenerico(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return Math.round(valor);
  }
  if (typeof valor === "string" && valor.trim() !== "") {
    const n = Number(valor.trim().replace(",", "."));
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  return null;
}

const MESES = new Map([
  ["janeiro", 1],
  ["fevereiro", 2],
  ["marco", 3],
  ["abril", 4],
  ["maio", 5],
  ["junho", 6],
  ["julho", 7],
  ["agosto", 8],
  ["setembro", 9],
  ["outubro", 10],
  ["novembro", 11],
  ["dezembro", 12],
]);

function semAcento(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function montarData(
  ano: number,
  mes: number,
  dia: number,
  hora: number,
  minuto: number,
  segundo: number,
): string | null {
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  if (
    mes < 1 ||
    mes > 12 ||
    dia < 1 ||
    dia > diasNoMes ||
    hora > 23 ||
    minuto > 59 ||
    segundo > 59
  ) {
    return null;
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${ano}-${pad(mes)}-${pad(dia)}T${pad(hora)}:${pad(minuto)}:${pad(segundo)}-03:00`;
}

// Aceita Date, serial do Excel e textos nos formatos das plataformas:
// 2026-11-30 09:03 | 30/11/2026 09:03 | 11/30/2026 9:03:00 AM |
// "30 de novembro de 2026 23:33 hs." | "30 novembro 2026 21:45".
// Numericos ambiguios seguem o formato do relatorio (padrao DMY).
export function converterDataGenerica(
  valor: unknown,
  formatoNumerico: "DMY" | "MDY" = "DMY",
): string | null {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return valor.toISOString();
  }
  if (typeof valor === "number" && Number.isFinite(valor)) {
    const ms = Date.UTC(1899, 11, 30) + Math.round(valor * 86400000);
    const data = new Date(ms);
    return Number.isNaN(data.getTime()) ? null : data.toISOString();
  }
  if (typeof valor !== "string") {
    return null;
  }

  const texto = valor.trim();

  const longo =
    /^(\d{1,2})(?: de)? ([a-zç]+)(?: de)? (\d{4})(?:\s*(?:às?\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?)?(?:\s*hs\.?)?$/i.exec(
      texto,
    );
  if (longo) {
    const mes = MESES.get(semAcento(longo[2].toLowerCase()));
    if (!mes) return null;
    return montarData(
      Number(longo[3]),
      mes,
      Number(longo[1]),
      Number(longo[4] ?? 0),
      Number(longo[5] ?? 0),
      Number(longo[6] ?? 0),
    );
  }

  const numerico =
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?(?:\s*([AaPp][Mm]))?$/.exec(
      texto,
    );
  if (numerico) {
    const primeiro = Number(numerico[1]);
    const segundo = Number(numerico[2]);
    const dia = formatoNumerico === "DMY" ? primeiro : segundo;
    const mes = formatoNumerico === "DMY" ? segundo : primeiro;
    let hora = Number(numerico[4] ?? 0);
    const meridiano = numerico[7]?.toUpperCase();
    if (meridiano === "PM" && hora < 12) hora += 12;
    if (meridiano === "AM" && hora === 12) hora = 0;
    return montarData(
      Number(numerico[3]),
      mes,
      dia,
      hora,
      Number(numerico[5] ?? 0),
      Number(numerico[6] ?? 0),
    );
  }

  const iso =
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(
      texto,
    );
  if (iso) {
    return montarData(
      Number(iso[1]),
      Number(iso[2]),
      Number(iso[3]),
      Number(iso[4] ?? 0),
      Number(iso[5] ?? 0),
      Number(iso[6] ?? 0),
    );
  }

  if (/^\d{4}-\d{2}-\d{2}T.*([Zz]|[+-]\d{2}:?\d{2})$/.test(texto)) {
    return texto;
  }
  return null;
}
