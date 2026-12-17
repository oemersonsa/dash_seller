import Link from "next/link";
import { formatarBps, formatarCentavos, formatarComSinal } from "@/domain/dinheiro";
import { calcularMetaDoMes } from "@/domain/metas";
import { papelEditaCatalogo } from "@/domain/papeis";
import {
  hojeEmSaoPaulo,
  periodoAnterior,
  periodoAnoAnterior,
  resolverPeriodo,
} from "@/domain/periodos";
import { GraficoEvolucao } from "@/features/painel/components/grafico-evolucao";
import { buscarResumoPeriodo, buscarSeriePeriodo, type ResumoPeriodo } from "@/features/painel/queries";
import { listarMetasDoMes } from "@/features/metas/queries";
import { BotaoImprimir } from "@/features/relatorios/components/botao-imprimir";
import { ExportarXlsx } from "@/features/relatorios/components/exportar-xlsx";
import { FormularioFechamento } from "@/features/relatorios/components/formulario-fechamento";
import {
  buscarFechamento,
  buscarRankingProdutos,
  listarMotivos,
  listarPedidosMargemNegativa,
} from "@/features/relatorios/queries";
import { listarLojas, listarPlataformas } from "@/features/produtos/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { formatarData, formatarDataHora } from "@/lib/formatacao";

function valorParam(
  params: Record<string, string | string[] | undefined>,
  chave: string,
): string {
  const valor = params[chave];
  if (Array.isArray(valor)) return valor[0] ?? "";
  return valor ?? "";
}

function janela(periodo: { inicio: string; fim: string }) {
  return {
    inicio: `${periodo.inicio}T00:00:00-03:00`,
    fimExclusivo: `${periodo.fim}T23:59:59.999-03:00`,
  };
}

export default async function PaginaRelatorios({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const hoje = hojeEmSaoPaulo();
  const mesAtualIso = resolverPeriodo("mes", hoje).inicio;

  const mesParam = valorParam(params, "mes");
  const mesIso = /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam)
    ? `${mesParam}-01`
    : mesAtualIso;
  const plataformaParam = valorParam(params, "plataforma");
  const plataformaId = plataformaParam || null;

  const periodoMes = resolverPeriodo("mes", mesIso);
  const anterior = periodoAnterior(periodoMes, "mes", periodoMes.fim);
  const anoAnterior = periodoAnoAnterior(periodoMes, periodoMes.fim);

  const atual = await buscarPerfilAtual();
  const ehOperador = atual?.papel === "operador";
  const podeFechar = atual ? papelEditaCatalogo(atual.papel) : false;

  const [plataformas, lojas, metas] = await Promise.all([
    listarPlataformas(),
    listarLojas(),
    listarMetasDoMes(mesIso),
  ]);
  const metaEscopo =
    metas.find((meta) => meta.plataformaId === plataformaId) ?? null;
  const lojasFiltro = plataformaId
    ? lojas
        .filter((loja) => loja.plataforma_id === plataformaId)
        .map((loja) => loja.id)
    : null;

  const janelaAtual = janela(periodoMes);
  const [resumoAtual, resumoAnterior, resumoAnoAnterior, serie, ranking, fechamento, pedidosNegativos, motivos] =
    await Promise.all([
      buscarResumoPeriodo({ ...janelaAtual, lojas: lojasFiltro }),
      buscarResumoPeriodo({ ...janela(anterior), lojas: lojasFiltro }),
      buscarResumoPeriodo({ ...janela(anoAnterior), lojas: lojasFiltro }),
      buscarSeriePeriodo({
        ...janelaAtual,
        granularidade: "dia",
        lojas: lojasFiltro,
      }),
      buscarRankingProdutos({ ...janelaAtual, lojas: lojasFiltro }),
      buscarFechamento(mesIso, plataformaId),
      listarPedidosMargemNegativa({ ...janelaAtual, lojas: lojasFiltro }),
      listarMotivos({ inicio: mesIso, fimExclusivo: janelaAtual.fimExclusivo }),
    ]);

  const exibido: ResumoPeriodo = fechamento
    ? {
        faturamento_bruto: fechamento.foto.faturamento_bruto,
        faturamento_liquido: fechamento.foto.faturamento_liquido,
        margem: fechamento.foto.margem,
        margem_pct_bps: fechamento.foto.margem_pct_bps,
        pedidos: fechamento.foto.pedidos,
        unidades: fechamento.foto.unidades,
        ticket_medio: fechamento.foto.ticket_medio,
        cancelamentos: fechamento.foto.cancelamentos,
        devolucoes: fechamento.foto.devolucoes,
        pedidos_prejuizo: fechamento.foto.pedidos_prejuizo,
        por_plataforma: fechamento.foto.por_plataforma,
      }
    : resumoAtual;

  const mudouAposFechamento = fechamento
    ? fechamento.foto.faturamento_liquido !== resumoAtual.faturamento_liquido ||
      fechamento.foto.margem !== resumoAtual.margem ||
      fechamento.foto.pedidos !== resumoAtual.pedidos
    : false;

  const calculoMeta =
    metaEscopo && mesIso === mesAtualIso
      ? calcularMetaDoMes({
          realizado: resumoAtual.faturamento_liquido,
          meta: metaEscopo.faturamento,
          mesIso,
          hojeIso: hoje,
        })
      : null;

  const linhasIndicadores: {
    rotulo: string;
    atual: string;
    anterior: string;
    anoAnterior: string;
  }[] = [
    {
      rotulo: "Faturamento bruto",
      atual: formatarCentavos(exibido.faturamento_bruto),
      anterior: formatarCentavos(resumoAnterior.faturamento_bruto),
      anoAnterior: formatarCentavos(resumoAnoAnterior.faturamento_bruto),
    },
    {
      rotulo: "Faturamento líquido",
      atual: formatarCentavos(exibido.faturamento_liquido),
      anterior: formatarCentavos(resumoAnterior.faturamento_liquido),
      anoAnterior: formatarCentavos(resumoAnoAnterior.faturamento_liquido),
    },
    ...(!ehOperador
      ? [
          {
            rotulo: "Margem",
            atual: formatarComSinal(exibido.margem ?? 0),
            anterior: formatarComSinal(resumoAnterior.margem ?? 0),
            anoAnterior: formatarComSinal(resumoAnoAnterior.margem ?? 0),
          },
          {
            rotulo: "Margem %",
            atual:
              exibido.margem_pct_bps !== null
                ? formatarBps(exibido.margem_pct_bps)
                : "sem base",
            anterior:
              resumoAnterior.margem_pct_bps !== null
                ? formatarBps(resumoAnterior.margem_pct_bps)
                : "sem base",
            anoAnterior:
              resumoAnoAnterior.margem_pct_bps !== null
                ? formatarBps(resumoAnoAnterior.margem_pct_bps)
                : "sem base",
          },
        ]
      : []),
    {
      rotulo: "Pedidos válidos",
      atual: String(exibido.pedidos),
      anterior: String(resumoAnterior.pedidos),
      anoAnterior: String(resumoAnoAnterior.pedidos),
    },
    {
      rotulo: "Unidades",
      atual: String(exibido.unidades),
      anterior: String(resumoAnterior.unidades),
      anoAnterior: String(resumoAnoAnterior.unidades),
    },
    {
      rotulo: "Ticket médio",
      atual:
        exibido.ticket_medio !== null
          ? formatarCentavos(exibido.ticket_medio)
          : "sem base",
      anterior:
        resumoAnterior.ticket_medio !== null
          ? formatarCentavos(resumoAnterior.ticket_medio)
          : "sem base",
      anoAnterior:
        resumoAnoAnterior.ticket_medio !== null
          ? formatarCentavos(resumoAnoAnterior.ticket_medio)
          : "sem base",
    },
    {
      rotulo: "Cancelamentos",
      atual: String(exibido.cancelamentos),
      anterior: String(resumoAnterior.cancelamentos),
      anoAnterior: String(resumoAnoAnterior.cancelamentos),
    },
    {
      rotulo: "Devoluções",
      atual: String(exibido.devolucoes),
      anterior: String(resumoAnterior.devolucoes),
      anoAnterior: String(resumoAnoAnterior.devolucoes),
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-tinta">
          Relatório — {mesIso.slice(5, 7)}/{mesIso.slice(0, 4)}
        </h1>
        <div className="flex gap-2 print:hidden">
          <BotaoImprimir />
          <ExportarXlsx
            mesRotulo={mesIso.slice(0, 7)}
            resumo={exibido}
            resumoAnterior={resumoAnterior}
            resumoAnoAnterior={resumoAnoAnterior}
            porPlataforma={exibido.por_plataforma}
            serie={serie}
            rankingFaturamento={ranking.por_faturamento}
            rankingMargem={ranking.por_margem}
            pedidosNegativos={pedidosNegativos}
            motivosDevolucao={motivos.devolucoes}
            motivosCancelamento={motivos.cancelamentos}
          />
        </div>
      </div>

      <form
        method="get"
        action="/relatorios"
        className="mt-4 grid gap-3 rounded-md border border-tinta/10 bg-superficie p-4 md:grid-cols-3 print:hidden"
      >
        <div>
          <label htmlFor="rel-mes" className="text-sm font-medium text-tinta">
            Mês
          </label>
          <input
            id="rel-mes"
            name="mes"
            type="month"
            required
            defaultValue={mesIso.slice(0, 7)}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          />
        </div>
        <div>
          <label
            htmlFor="rel-plataforma"
            className="text-sm font-medium text-tinta"
          >
            Escopo
          </label>
          <select
            id="rel-plataforma"
            name="plataforma"
            defaultValue={plataformaId ?? ""}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          >
            <option value="">Consolidado (todas)</option>
            {plataformas.map((plataforma) => (
              <option key={plataforma.id} value={plataforma.id}>
                {plataforma.nome}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="flex min-h-11 items-center justify-center self-end rounded-md bg-primaria px-4 font-semibold text-superficie hover:opacity-90"
        >
          Gerar relatório
        </button>
      </form>

      {fechamento ? (
        <p
          role="note"
          className="mt-4 rounded-md border border-primaria bg-superficie px-3 py-2 text-sm text-tinta"
        >
          Mês fechado em {formatarDataHora(fechamento.criadoEm)}
          {fechamento.fechadoPorNome
            ? ` por ${fechamento.fechadoPorNome}`
            : ""}
          . Os indicadores abaixo são a foto do fechamento.
        </p>
      ) : null}
      {mudouAposFechamento ? (
        <p
          role="alert"
          className="mt-3 rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao"
        >
          Os números mudaram depois do fechamento (ex.: devolução
          retroativa). A comparação abaixo usa os dados atuais.
        </p>
      ) : null}

      {calculoMeta ? (
        <p className="mt-4 text-tinta tabular-nums">
          Meta do mês:{" "}
          {calculoMeta.percentualBps !== null
            ? formatarBps(calculoMeta.percentualBps)
            : "sem meta"}{" "}
          · falta {formatarCentavos(calculoMeta.falta)} · projeção{" "}
          {formatarCentavos(calculoMeta.projecao)}
        </p>
      ) : null}

      <section className="mt-4 overflow-x-auto rounded-md border border-tinta/10 bg-superficie">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-tinta/10 text-left text-tinta/70">
              <th className="px-4 py-3 font-medium">Indicador</th>
              <th className="px-4 py-3 text-right font-medium">Atual</th>
              <th className="px-4 py-3 text-right font-medium">Mês anterior</th>
              <th className="px-4 py-3 text-right font-medium">Ano anterior</th>
            </tr>
          </thead>
          <tbody>
            {linhasIndicadores.map((linha) => (
              <tr
                key={linha.rotulo}
                className="border-b border-tinta/5 last:border-b-0"
              >
                <td className="px-4 py-2.5 text-tinta">{linha.rotulo}</td>
                <td className="px-4 py-2.5 text-right font-medium text-tinta tabular-nums">
                  {linha.atual}
                </td>
                <td className="px-4 py-2.5 text-right text-tinta/70 tabular-nums">
                  {linha.anterior}
                </td>
                <td className="px-4 py-2.5 text-right text-tinta/70 tabular-nums">
                  {linha.anoAnterior}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-4 rounded-md border border-tinta/10 bg-superficie p-4">
        <h2 className="font-semibold text-tinta">Evolução diária</h2>
        {resumoAtual.pedidos === 0 && resumoAtual.cancelamentos === 0 ? (
          <p className="mt-3 text-tinta/70">
            Sem dados no período selecionado.
          </p>
        ) : (
          <div className="mt-3">
            <GraficoEvolucao dados={serie} mostrarMargem={!ehOperador} />
          </div>
        )}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-md border border-tinta/10 bg-superficie p-4">
          <h2 className="font-semibold text-tinta">Top produtos por faturamento</h2>
          {ranking.por_faturamento.length === 0 ? (
            <p className="mt-3 text-tinta/70">Sem produtos no período.</p>
          ) : (
            <ol className="mt-3 flex flex-col gap-2">
              {ranking.por_faturamento.map((produto, indice) => (
                <li
                  key={produto.produto_id}
                  className="flex items-baseline justify-between gap-2"
                >
                  <span className="text-tinta">
                    {indice + 1}. {produto.sku_interno} · {produto.nome}
                  </span>
                  <span className="text-tinta tabular-nums">
                    {formatarCentavos(produto.faturamento)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="rounded-md border border-tinta/10 bg-superficie p-4">
          <h2 className="font-semibold text-tinta">Top produtos por margem direta</h2>
          {ehOperador ? (
            <p className="mt-3 text-tinta/70">
              Margem não é exibida para o seu perfil.
            </p>
          ) : ranking.por_margem.length === 0 ? (
            <p className="mt-3 text-tinta/70">Sem produtos no período.</p>
          ) : (
            <ol className="mt-3 flex flex-col gap-2">
              {ranking.por_margem.map((produto, indice) => (
                <li
                  key={produto.produto_id}
                  className="flex items-baseline justify-between gap-2"
                >
                  <span className="text-tinta">
                    {indice + 1}. {produto.sku_interno} · {produto.nome}
                  </span>
                  <span className="text-tinta tabular-nums">
                    {formatarComSinal(produto.margem_direta)}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-3 text-xs text-tinta/60">
            Margem direta do item no período (sem rateio de taxas e
            imposto do pedido).
          </p>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-md border border-tinta/10 bg-superficie p-4">
          <h2 className="font-semibold text-tinta">
            Pedidos com margem negativa
          </h2>
          {ehOperador ? (
            <p className="mt-3 text-tinta/70">
              Margem não é exibida para o seu perfil.
            </p>
          ) : pedidosNegativos.length === 0 ? (
            <p className="mt-3 text-tinta/70">
              Nenhum pedido com prejuízo no período.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {pedidosNegativos.slice(0, 20).map((pedido) => (
                <li
                  key={pedido.pedidoId}
                  className="flex items-baseline justify-between gap-2"
                >
                  <Link
                    href={`/pedidos/${pedido.pedidoId}`}
                    className="font-medium text-primaria underline-offset-4 hover:underline"
                  >
                    {pedido.numero}
                  </Link>
                  <span className="text-sm text-tinta/60">
                    {pedido.lojaNome} · {formatarData(pedido.dataVenda.slice(0, 10))}
                  </span>
                  <span className="text-negativo tabular-nums">
                    {formatarComSinal(pedido.margem)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-md border border-tinta/10 bg-superficie p-4">
          <h2 className="font-semibold text-tinta">Motivos no mês</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-medium text-tinta/70">Devoluções</h3>
              {motivos.devolucoes.length === 0 ? (
                <p className="mt-1 text-tinta/70">Nenhuma.</p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1">
                  {motivos.devolucoes.map((motivo) => (
                    <li
                      key={motivo.motivo}
                      className="flex justify-between gap-2 text-tinta"
                    >
                      <span>{motivo.motivo}</span>
                      <span className="tabular-nums">{motivo.quantidade}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="text-sm font-medium text-tinta/70">
                Cancelamentos
              </h3>
              {motivos.cancelamentos.length === 0 ? (
                <p className="mt-1 text-tinta/70">Nenhum.</p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1">
                  {motivos.cancelamentos.map((motivo) => (
                    <li
                      key={motivo.motivo}
                      className="flex justify-between gap-2 text-tinta"
                    >
                      <span>{motivo.motivo}</span>
                      <span className="tabular-nums">{motivo.quantidade}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {podeFechar ? (
        <div className="mt-4 max-w-md print:hidden">
          <FormularioFechamento
            mesIso={mesIso}
            plataformaId={plataformaId ?? ""}
            plataformas={plataformas}
            fechado={fechamento !== null}
          />
        </div>
      ) : null}
    </>
  );
}
