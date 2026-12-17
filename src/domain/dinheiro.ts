// Dinheiro e inteiro em centavos; percentual e inteiro em pontos-base
// (6% = 600). Conversoes de texto em reais/percentual moram aqui.

export function converterReaisParaCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/\s|R\$/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(limpo)) {
    return null;
  }
  const [inteiros, centavos = ""] = limpo.split(",");
  const inteiroLimpo = inteiros.replace(/\./g, "");
  const total =
    Number(inteiroLimpo || "0") * 100 + Number(centavos.padEnd(2, "0"));
  return Number.isSafeInteger(total) ? total : null;
}

export function formatarCentavos(valor: number | bigint | string): string {
  const centavos =
    typeof valor === "string" ? BigInt(valor) : BigInt(valor);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(centavos) / 100);
}

export function formatarComSinal(centavos: number): string {
  if (centavos === 0) {
    return formatarCentavos(0);
  }
  const sinal = centavos < 0 ? "−" : "+";
  return `${sinal}${formatarCentavos(Math.abs(centavos))}`;
}

export function converterPercentualParaBps(texto: string): number | null {
  const limpo = texto.trim().replace(/\s|%/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) {
    return null;
  }
  const percentual = Number(limpo);
  if (percentual > 100) {
    return null;
  }
  return Math.round(percentual * 100);
}

export function formatarBps(bps: number): string {
  const percentual = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(bps / 100);
  return `${percentual}%`;
}
