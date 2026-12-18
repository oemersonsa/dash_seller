import { formatarBps, formatarCentavos, formatarComSinal } from "@/domain/dinheiro";
import { montarExtrato, rotuloLancamento } from "@/domain/extrato";
import { formatarData } from "@/lib/formatacao";
import type { PedidoDetalhe } from "../queries";

// Elemento marcante do detalhe (docs/04-visual.md): o extrato em
// cascata, do valor vendido a margem, linha a linha.
export function ExtratoPedido({ detalhe }: { detalhe: PedidoDetalhe }) {
  const extrato = montarExtrato({
    lancamentos: detalhe.lancamentos,
    itens: detalhe.itens.map((item) => ({
      quantidade: item.quantidade,
      custo_unit: item.custoUnit,
      embalagem_unit: item.embalagemUnit,
    })),
    impostoValor: detalhe.margem?.imposto_valor ?? null,
    margemView: detalhe.margem?.margem ?? null,
  });

  return (
    <section className="rounded-md border border-tinta/10 bg-superficie p-4">
      <h2 className="font-semibold text-tinta">Extrato do pedido</h2>

      <ol className="relative ml-2 mt-4 space-y-3 border-l-2 border-primaria/25 pl-5">
        {detalhe.lancamentos.map((lancamento) => (
          <li
            key={lancamento.id}
            className="relative flex items-baseline justify-between gap-3"
          >
            <span
              aria-hidden="true"
              className="absolute -left-6 top-2 size-2.5 rounded-full bg-primaria"
            />
            <span>
              <span className="text-tinta">
                {rotuloLancamento(lancamento.tipo)}
              </span>
              <span className="block text-xs text-tinta/60">
                {lancamento.origem} · {lancamento.chaveOrigem} ·{" "}
                {formatarData(lancamento.data)}
              </span>
            </span>
            <span
              className={`tabular-nums ${
                lancamento.valor < 0 ? "text-negativo" : "text-tinta"
              }`}
            >
              {formatarComSinal(lancamento.valor)}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex items-baseline justify-between gap-3 rounded-md bg-fundo px-3 py-2">
        <span className="font-medium text-tinta">Total de lançamentos</span>
        <span className="font-semibold text-tinta tabular-nums">
          {formatarComSinal(extrato.totalLancamentos)}
        </span>
      </div>

      {detalhe.margem ? (
        <>
          <ul className="mt-2 divide-y divide-tinta/5">
            <li className="flex items-baseline justify-between gap-3 py-1.5">
              <span className="text-tinta">Custo dos produtos</span>
              <span className="text-negativo tabular-nums">
                {formatarComSinal(-(extrato.custoTotal ?? 0))}
              </span>
            </li>
            <li className="flex items-baseline justify-between gap-3 py-1.5">
              <span className="text-tinta">Embalagem</span>
              <span className="text-negativo tabular-nums">
                {formatarComSinal(-(extrato.embalagemTotal ?? 0))}
              </span>
            </li>
            <li className="flex items-baseline justify-between gap-3 py-1.5">
              <span className="text-tinta">
                Imposto ({formatarBps(detalhe.impostoBps)})
              </span>
              <span className="text-negativo tabular-nums">
                {formatarComSinal(-detalhe.margem.imposto_valor)}
              </span>
            </li>
          </ul>
          <div className="mt-3 flex items-baseline justify-between gap-3 rounded-md border-t-2 border-primaria bg-primaria/5 px-3 py-2">
            <span className="font-semibold text-tinta">
              Margem{" "}
              {detalhe.margem.margem_pct_bps !== null ? (
                <span className="text-sm text-tinta/60">
                  ({formatarBps(detalhe.margem.margem_pct_bps)})
                </span>
              ) : null}
            </span>
            <span className="text-lg font-semibold text-tinta tabular-nums">
              {formatarComSinal(detalhe.margem.margem)}
            </span>
          </div>
        </>
      ) : (
        <p
          role="note"
          className="mt-3 rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao"
        >
          Margem e custos não são exibidos para o seu perfil.
        </p>
      )}

      {detalhe.margem?.margem_provisoria ? (
        <p
          role="note"
          className="mt-3 rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao"
        >
          Margem provisória: pedido com item sem custo cadastrado.
        </p>
      ) : null}

      {extrato.confere === false ? (
        <p
          role="alert"
          className="mt-3 rounded-md border border-negativo bg-superficie px-3 py-2 text-sm text-negativo"
        >
          O extrato não fecha com a margem calculada: divergência de{" "}
          {formatarCentavos(
            Math.abs(
              (extrato.margemCalculada ?? 0) - (detalhe.margem?.margem ?? 0),
            ),
          )}
          .
        </p>
      ) : null}
    </section>
  );
}
