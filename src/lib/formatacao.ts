// Datas do banco chegam como "AAAA-MM-DD"; exibicao exige dd/mm/aaaa
// sem conversao de fuso.
export function formatarData(dataIso: string): string {
  const [ano, mes, dia] = dataIso.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function formatarDataHora(dataIso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(dataIso));
}
