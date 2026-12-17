export type FiltrosPedidos = {
  busca: string;
  lojaId: string;
  status: string;
  de: string;
  ate: string;
  pagina: number;
};

export const paginaPadrao = 1;
export const itensPorPagina = 20;

function primeiroValor(
  params: Record<string, string | string[] | undefined>,
  chave: string,
): string {
  const valor = params[chave];
  if (Array.isArray(valor)) return valor[0] ?? "";
  return valor ?? "";
}

export function lerFiltros(
  params: Record<string, string | string[] | undefined>,
): FiltrosPedidos {
  const paginaBruta = Number(primeiroValor(params, "pagina"));
  return {
    busca: primeiroValor(params, "q"),
    lojaId: primeiroValor(params, "loja"),
    status: primeiroValor(params, "status"),
    de: primeiroValor(params, "de"),
    ate: primeiroValor(params, "ate"),
    pagina:
      Number.isInteger(paginaBruta) && paginaBruta >= 1
        ? paginaBruta
        : paginaPadrao,
  };
}

export function montarUrlPedidos(
  filtros: FiltrosPedidos,
  pagina: number,
): string {
  const params = new URLSearchParams();
  if (filtros.busca) params.set("q", filtros.busca);
  if (filtros.lojaId) params.set("loja", filtros.lojaId);
  if (filtros.status) params.set("status", filtros.status);
  if (filtros.de) params.set("de", filtros.de);
  if (filtros.ate) params.set("ate", filtros.ate);
  if (pagina > 1) params.set("pagina", String(pagina));
  const query = params.toString();
  return query ? `/pedidos?${query}` : "/pedidos";
}
