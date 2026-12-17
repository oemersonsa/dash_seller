import { formatarBps, formatarCentavos, formatarComSinal } from "@/domain/dinheiro";
import { montarExtrato, rotuloLancamento } from "@/domain/extrato";
import { formatarData } from "@/lib/formatacao";
import type { PedidoDetalhe } from "../queries";

function LinhaExtrato({
  rotulo,
  detalhe,
  valor,
  forte,
}: {
  rotulo: string;
  detalhe?: string;
  valor: number;
  forte?: boolean;
}) {
  return (
    <li
      className={`flex items-baseline justify-between gap-3 py-1.5 ${
        forte ? "border-t border-tinta/15 font-semibold" : ""
      }`}
    >
      <span>
        <span className="text-tinta">{rotulo}</span>
        {detalhe ? (
          <span className="block text-xs text-tinta/60">{detalhe}</span>
        ) : null}
      </span>
      <span className="text-tinta tabular-nums">
        {formatarComSinal(valor)}
      </span>
    </li>
  );
}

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
      <ol className="mt-3 divide-y divide-tinta/5">
        {detalhe.lancamentos.map((lancamento) => (
          <LinhaExtrato
            key={lancamento.id}
            rotulo={rotuloLancamento(lancamento.tipo)}
            detalhe={`${lancamento.origem} · ${lancamento.chaveOrigem} · ${formatarData(lancamento.data)}`}
            valor={lancamento.valor}
          />
        ))}
      </ol>
      <ul className="mt-2">
        <LinhaExtrato
          rotulo="Total de lançamentos"
          valor={extrato.totalLancamentos}
          forte
        />
        {detalhe.margem ? (
          <>
            <LinhaExtrato
              rotulo="Custo dos produtos"
              valor={-(extrato.custoTotal ?? 0)}
            />
            <LinhaExtrato
              rotulo="Embalagem"
              valor={-(extrato.embalagemTotal ?? 0)}
            />
            <LinhaExtrato
              rotulo={`Imposto (${formatarBps(detalhe.impostoBps)})`}
              valor={-detalhe.margem.imposto_valor}
            />
            <li className="flex items-baseline justify-between gap-3 border-t border-tinta/15 py-2">
              <span className="font-semibold text-tinta">
                Margem{" "}
                {detalhe.margem.margem_pct_bps !== null ? (
                  <span className="text-sm text-tinta/60">
                    ({formatarBps(detalhe.margem.margem_pct_bps)})
                  </span>
                ) : null}
              </span>
              <span className="font-semibold text-tinta tabular-nums">
                {formatarComSinal(detalhe.margem.margem)}
              </span>
            </li>
          </>
        ) : (
          <p
            role="note"
            className="mt-3 rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao"
          >
            Margem e custos não são exibidos para o seu perfil.
          </p>
        )}
      </ul>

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
