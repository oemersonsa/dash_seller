import Link from "next/link";
import { formatarCentavos } from "@/domain/dinheiro";
import { rotulosStatusPedido } from "@/domain/status";
import { ExtratoPedido } from "@/features/pedidos/components/extrato-pedido";
import { buscarPedidoDetalhe } from "@/features/pedidos/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { formatarData, formatarDataHora } from "@/lib/formatacao";

const rotulosTipoPendencia: Record<string, string> = {
  sku_sem_vinculo: "SKU sem vínculo",
  sem_custo: "Sem custo",
  conflito_status: "Conflito de status",
};

export default async function PaginaDetalhePedido({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [detalhe, atual] = await Promise.all([
    buscarPedidoDetalhe(id),
    buscarPerfilAtual(),
  ]);

  if (!detalhe) {
    return (
      <>
        <h1 className="text-2xl font-semibold text-tinta">Pedido</h1>
        <p
          role="alert"
          className="mt-4 rounded-md border border-negativo bg-superficie px-3 py-2 text-sm text-negativo"
        >
          Pedido não encontrado.
        </p>
        <p className="mt-4 text-sm">
          <Link
            href="/pedidos"
            className="font-medium text-primaria underline-offset-4 hover:underline"
          >
            Voltar para a lista
          </Link>
        </p>
      </>
    );
  }

  const ehOperador = atual?.papel === "operador";

  return (
    <>
      <p className="text-sm">
        <Link
          href="/pedidos"
          className="font-medium text-primaria underline-offset-4 hover:underline"
        >
          ← Pedidos
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">
        Pedido {detalhe.numeroExterno}
      </h1>
      <p className="mt-1 text-tinta/70">
        {detalhe.plataformaNome} · {detalhe.lojaNome} ·{" "}
        {rotulosStatusPedido[
          detalhe.status as keyof typeof rotulosStatusPedido
        ] ?? detalhe.status}{" "}
        · {formatarDataHora(detalhe.dataVenda)}
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ExtratoPedido detalhe={detalhe} />

        <section className="rounded-md border border-tinta/10 bg-superficie p-4">
          <h2 className="font-semibold text-tinta">Itens</h2>
          {detalhe.itens.length === 0 ? (
            <p className="mt-3 text-tinta/70">Nenhum item.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {detalhe.itens.map((item) => (
                <li
                  key={item.id}
                  className="border-b border-tinta/5 pb-3 last:border-b-0 last:pb-0"
                >
                  <p className="font-medium text-tinta">
                    {item.skuExterno}
                    {item.skuInterno ? (
                      <span className="text-tinta/60">
                        {" "}
                        → {item.skuInterno}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm text-tinta/70 tabular-nums">
                    {item.quantidade} × {formatarCentavos(item.precoUnit)}
                    {!ehOperador && item.custoUnit !== null
                      ? ` · custo ${formatarCentavos(item.custoUnit)}`
                      : ""}
                    {!ehOperador && item.embalagemUnit !== null
                      ? ` · embalagem ${formatarCentavos(item.embalagemUnit)}`
                      : ""}
                  </p>
                  {item.produtoId === null ? (
                    <p className="mt-1 text-sm text-atencao">
                      Sem vínculo com produto.
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-4 rounded-md border border-tinta/10 bg-superficie p-4">
        <h2 className="font-semibold text-tinta">Histórico e origem</h2>
        {detalhe.importacoes.length === 0 ? (
          <p className="mt-2 text-tinta/70">
            Nenhuma importação vinculada aos lançamentos.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {detalhe.importacoes.map((importacao) => (
              <li key={importacao.id} className="text-tinta">
                {importacao.nomeArquivo || "arquivo"} · {importacao.relatorio}
                {importacao.aplicadoEm ? (
                  <span className="text-tinta/60">
                    {" "}
                    · aplicado em {formatarDataHora(importacao.aplicadoEm)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {detalhe.pendencias.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-2 border-t border-tinta/10 pt-4">
            {detalhe.pendencias.map((pendencia) => (
              <li key={pendencia.id}>
                <span className="font-medium text-tinta">
                  {rotulosTipoPendencia[pendencia.tipo] ?? pendencia.tipo}
                </span>{" "}
                <span className="text-tinta/70">· {pendencia.detalhe}</span>{" "}
                <span className="text-sm text-tinta/60">
                  ·{" "}
                  {pendencia.resolvidaEm
                    ? `resolvida em ${formatarDataHora(pendencia.resolvidaEm)}`
                    : "em aberto"}
                </span>
              </li>
            ))}
          </ul>
        ) : null}

        <p className="mt-4 border-t border-tinta/10 pt-3 text-sm text-tinta/60">
          Venda em {formatarData(detalhe.dataVenda.slice(0, 10))} · imposto
          de {detalhe.impostoBps / 100}%
          {detalhe.margem?.margem_provisoria
            ? " · margem provisória (item sem custo)"
            : ""}
        </p>
      </section>
    </>
  );
}
