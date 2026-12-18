import Link from "next/link";
import { formatarBps, formatarCentavos, formatarComSinal } from "@/domain/dinheiro";
import {
  rotulosStatusPedido,
  statusPedido,
  type StatusPedido,
} from "@/domain/status";
import {
  itensPorPagina,
  lerFiltros,
  montarUrlPedidos,
} from "@/features/pedidos/filtros";
import { buscarPedidos } from "@/features/pedidos/queries";
import { listarLojas } from "@/features/produtos/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { formatarDataHora } from "@/lib/formatacao";

const classesStatus: Record<StatusPedido, string> = {
  pendente: "border-tinta/20 bg-fundo text-tinta/70",
  pago: "border-primaria/30 bg-primaria/10 text-primaria",
  enviado: "border-primaria/30 bg-primaria/10 text-primaria",
  entregue: "border-positivo/30 bg-positivo/10 text-positivo",
  cancelado: "border-negativo/30 bg-negativo/10 text-negativo",
  devolucao_aberta: "border-atencao/40 bg-atencao/10 text-atencao",
  devolvido_parcial: "border-atencao/40 bg-atencao/10 text-atencao",
  devolvido: "border-atencao/40 bg-atencao/10 text-atencao",
};

function SeloStatus({ status }: { status: StatusPedido }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${classesStatus[status]}`}
    >
      {rotulosStatusPedido[status]}
    </span>
  );
}

export default async function PaginaPedidos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filtros = lerFiltros(await searchParams);
  const atual = await buscarPerfilAtual();
  const ehOperador = atual?.papel === "operador";

  const [resultado, lojas] = await Promise.all([
    buscarPedidos(filtros),
    listarLojas(),
  ]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(resultado.total / itensPorPagina),
  );
  const paginaAtual = Math.min(filtros.pagina, totalPaginas);
  const temFiltro =
    filtros.busca !== "" ||
    filtros.lojaId !== "" ||
    filtros.status !== "" ||
    filtros.de !== "" ||
    filtros.ate !== "";

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Pedidos</h1>

      <dl className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3">
        <div className="rounded-md border border-tinta/10 bg-superficie px-3 py-2">
          <dt className="text-sm text-tinta/70">Pedidos</dt>
          <dd className="text-lg font-semibold text-tinta tabular-nums">
            {resultado.total}
          </dd>
        </div>
        <div className="rounded-md border border-tinta/10 bg-superficie px-3 py-2">
          <dt className="text-sm text-tinta/70">Faturamento bruto</dt>
          <dd className="text-lg font-semibold text-tinta tabular-nums">
            {formatarCentavos(resultado.faturamento_total)}
          </dd>
        </div>
        {!ehOperador && resultado.margem_total !== null ? (
          <div className="rounded-md border border-tinta/10 bg-superficie px-3 py-2">
            <dt className="text-sm text-tinta/70">Margem</dt>
            <dd className="text-lg font-semibold text-tinta tabular-nums">
              {formatarComSinal(resultado.margem_total)}
            </dd>
          </div>
        ) : null}
      </dl>

      <form
        method="get"
        action="/pedidos"
        className="mt-4 grid gap-3 rounded-md border border-tinta/10 bg-superficie p-4 md:grid-cols-5"
      >
        <div>
          <label htmlFor="filtro-q" className="text-sm font-medium text-tinta">
            Nº do pedido
          </label>
          <input
            id="filtro-q"
            name="q"
            type="search"
            defaultValue={filtros.busca}
            placeholder="Buscar número"
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          />
        </div>
        <div>
          <label
            htmlFor="filtro-loja"
            className="text-sm font-medium text-tinta"
          >
            Loja
          </label>
          <select
            id="filtro-loja"
            name="loja"
            defaultValue={filtros.lojaId}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          >
            <option value="">Todas</option>
            {lojas.map((loja) => (
              <option key={loja.id} value={loja.id}>
                {loja.plataformaNome} · {loja.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="filtro-status"
            className="text-sm font-medium text-tinta"
          >
            Status
          </label>
          <select
            id="filtro-status"
            name="status"
            defaultValue={filtros.status}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          >
            <option value="">Todos</option>
            {statusPedido.map((status) => (
              <option key={status} value={status}>
                {rotulosStatusPedido[status]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="filtro-de"
            className="text-sm font-medium text-tinta"
          >
            De
          </label>
          <input
            id="filtro-de"
            name="de"
            type="date"
            defaultValue={filtros.de}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          />
        </div>
        <div>
          <label
            htmlFor="filtro-ate"
            className="text-sm font-medium text-tinta"
          >
            Até
          </label>
          <input
            id="filtro-ate"
            name="ate"
            type="date"
            defaultValue={filtros.ate}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          />
        </div>
        <button
          type="submit"
          className="flex min-h-11 items-center justify-center rounded-md bg-primaria px-4 font-semibold text-superficie hover:opacity-90 md:col-span-5 md:w-40"
        >
          Filtrar
        </button>
      </form>

      {resultado.pedidos.length === 0 ? (
        <p className="mt-6 text-tinta/70">
          {temFiltro
            ? "Nenhum pedido com esses filtros."
            : "Nenhum pedido ainda. Importe sua primeira planilha na tela Importar."}
        </p>
      ) : (
        <>
          <table className="mt-6 hidden w-full border-collapse rounded-md border border-tinta/10 bg-superficie md:table">
            <thead>
              <tr className="border-b border-tinta/10 text-left text-sm text-tinta/70">
                <th className="px-4 py-3 font-medium">Número</th>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Loja</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Valor</th>
                {!ehOperador ? (
                  <th className="px-4 py-3 text-right font-medium">Margem</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {resultado.pedidos.map((pedido) => (
                <tr
                  key={pedido.id}
                  className="border-b border-tinta/5 last:border-b-0 hover:bg-fundo"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/pedidos/${pedido.id}`}
                      className="font-medium text-primaria underline-offset-4 hover:underline"
                    >
                      {pedido.numero_externo}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-tinta tabular-nums">
                    {formatarDataHora(pedido.data_venda)}
                  </td>
                  <td className="px-4 py-3 text-tinta">
                    {pedido.plataforma_nome} · {pedido.loja_nome}
                  </td>
                  <td className="px-4 py-3">
                    <SeloStatus status={pedido.status} />
                  </td>
                  <td className="px-4 py-3 text-right text-tinta tabular-nums">
                    {formatarCentavos(pedido.faturamento_bruto)}
                  </td>
                  {!ehOperador ? (
                    <td className="px-4 py-3 text-right text-tinta tabular-nums">
                      {pedido.margem !== null
                        ? `${formatarComSinal(pedido.margem)}${
                            pedido.margem_pct_bps !== null
                              ? ` (${formatarBps(pedido.margem_pct_bps)})`
                              : ""
                          }`
                        : "—"}
                      {pedido.margem_provisoria ? (
                        <span className="ml-1 text-xs text-atencao">
                          provisória
                        </span>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="mt-4 flex flex-col gap-2 md:hidden">
            {resultado.pedidos.map((pedido) => (
              <li key={pedido.id}>
                <Link
                  href={`/pedidos/${pedido.id}`}
                  className="flex flex-col gap-1 rounded-md border border-tinta/10 bg-superficie px-4 py-3"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-tinta">
                      {pedido.numero_externo}
                    </span>
                    <span className="text-tinta tabular-nums">
                      {formatarCentavos(pedido.faturamento_bruto)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-sm text-tinta/70">
                    {pedido.plataforma_nome} · {pedido.loja_nome} ·{" "}
                    <SeloStatus status={pedido.status} />
                  </span>
                  {!ehOperador ? (
                    <span className="text-sm text-tinta tabular-nums">
                      Margem{" "}
                      {pedido.margem !== null
                        ? formatarComSinal(pedido.margem)
                        : "—"}
                      {pedido.margem_provisoria ? (
                        <span className="ml-1 text-xs text-atencao">
                          provisória
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <nav
        aria-label="Paginação"
        className="mt-4 flex items-center justify-between"
      >
        {paginaAtual > 1 ? (
          <Link
            href={montarUrlPedidos(filtros, paginaAtual - 1)}
            className="flex min-h-11 items-center rounded-md border border-tinta/20 bg-superficie px-3 font-medium text-tinta hover:bg-fundo"
          >
            Anterior
          </Link>
        ) : (
          <span className="flex min-h-11 items-center px-3 text-tinta/40">
            Anterior
          </span>
        )}
        <span className="text-sm text-tinta tabular-nums">
          Página {paginaAtual} de {totalPaginas}
        </span>
        {paginaAtual < totalPaginas ? (
          <Link
            href={montarUrlPedidos(filtros, paginaAtual + 1)}
            className="flex min-h-11 items-center rounded-md border border-tinta/20 bg-superficie px-3 font-medium text-tinta hover:bg-fundo"
          >
            Próxima
          </Link>
        ) : (
          <span className="flex min-h-11 items-center px-3 text-tinta/40">
            Próxima
          </span>
        )}
      </nav>
    </>
  );
}
