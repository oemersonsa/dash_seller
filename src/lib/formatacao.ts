// Datas do banco chegam como "AAAA-MM-DD"; exibicao exige dd/mm/aaaa
// sem conversao de fuso.
export function formatarData(dataIso: string): string {
  const [ano, mes, dia] = dataIso.split("-");
  return `${dia}/${mes}/${ano}`;
}
