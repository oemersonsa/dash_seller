import Link from "next/link";
import { formatarBps, formatarCentavos, formatarComSinal } from "@/domain/dinheiro";
import { calcularMetaDoMes } from "@/domain/metas";
import {
  hojeEmSaoPaulo,
  montarComparacao,
  periodoPersonalizado,
  somarDiasIso,
  diferencaDiasIso,
  formatarVariacaoBps,
  formatarVariacaoPontosPercentuais,
  resolverPeriodo,
  variacaoBps,
  type GranularidadePeriodo,
} from "@/domain/periodos";
import { GraficoEvolucao } from "@/features/painel/components/grafico-evolucao";
import {
  buscarResumoPeriodo,
  buscarSeriePeriodo,
} from "@/features/painel/queries";
import { buscarMetaTotal } from "@/features/metas/queries";
import { listarPendenciasAbertas } from "@/features/pendencias/queries";
import { listarLojas, listarPlataformas } from "@/features/produtos/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { formatarData } from "@/lib/formatacao";

const granularidades: GranularidadePeriodo[] = [
  "dia",
  "semana",
  "mes",
  "ano",
];

const rotulosGranularidade: Record<string, string> = {
  dia: "Este dia",
  semana: "Esta semana",
  mes: "Este mês",
  ano: "Este ano",
  personalizado: "Personalizado",
};

function valorParam(
  params: Record<string, string | string[] | undefined>,
  chave: string,
): string {
  const valor = params[chave];
  if (Array.isArray(valor)) return valor[0] ?? "";
  return valor ?? "";
}

function CartaoIndicador({
  rotulo,
  valor,
  variacao,
  tomVariacao,
  anterior,
}: {
  rotulo: string;
  valor: string;
  variacao: string;
  tomVariacao: "positivo" | "negativo" | "atencao";
  anterior?: string;
}) {
  const classeVariacao =
    tomVariacao === "positivo"
      ? "text-positivo"
      : tomVariacao === "negativo"
        ? "text-negativo"
        : "text-atencao";
  return (
    <div className="rounded-md border border-tinta/10 bg-superficie px-4 py-3">
      <dt className="text-sm text-tinta/70">{rotulo}</dt>
      <dd className="mt-1 text-xl font-semibold text-tinta tabular-nums">
        {valor}
      </dd>
      <dd className={`text-sm font-medium tabular-nums ${classeVariacao}`}>
        {variacao}
      </dd>
      {anterior ? (
        <dd className="text-xs text-tinta/60 tabular-nums">
          anterior: {anterior}
        </dd>
      ) : null}
    </div>
  );
}

function tomDeVariacao(bps: number | null) {
  if (bps === null || bps === 0) return "atencao" as const;
  return bps > 0 ? ("positivo" as const) : ("negativo" as const);
}

export default async function PaginaPainel({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const hoje = hojeEmSaoPaulo();

  const granularidadeParam = valorParam(params, "periodo");
  const granularidade = (
    granularidades.includes(granularidadeParam as GranularidadePeriodo)
      ? granularidadeParam
      : granularidadeParam === "personalizado"
        ? "personalizado"
        : "mes"
  ) as GranularidadePeriodo | "personalizado";
  const comparar = valorParam(params, "comparar") === "ano_anterior"
    ? "ano_anterior"
    : "anterior";
  const plataformaId = valorParam(params, "plataforma");
  const lojaId = valorParam(params, "loja");

  let personalizado;
  if (granularidade === "personalizado") {
    try {
      personalizado = periodoPersonalizado(
        valorParam(params, "de") || hoje,
        valorParam(params, "ate") || hoje,
      );
    } catch {
      personalizado = undefined;
    }
  }
  const comparacao = montarComparacao(granularidade, hoje, personalizado);
  const periodoComparado =
    comparar === "ano_anterior" ? comparacao.anoAnterior : comparacao.anterior;

  const atual = await buscarPerfilAtual();
  const ehOperador = atual?.papel === "operador";

  const mesAtualIso = resolverPeriodo("mes", hoje).inicio;
  const [plataformas, lojas, metaTotal] = await Promise.all([
    listarPlataformas(),
    listarLojas(),
    buscarMetaTotal(mesAtualIso),
  ]);

  let lojasFiltro: string[] | null = null;
  if (lojaId) {
    lojasFiltro = [lojaId];
  } else if (plataformaId) {
    lojasFiltro = lojas
      .filter((loja) => loja.plataforma_id === plataformaId)
      .map((loja) => loja.id);
  }

  const inicioIso = (iso: string) => `${iso}T00:00:00-03:00`;
  const fimExclusivoIso = (iso: string) =>
    `${somarDiasIso(iso, 1)}T00:00:00-03:00`;

  const granularidadeSerie =
    granularidade === "ano" ||
    (granularidade === "personalizado" &&
      diferencaDiasIso(comparacao.atual.inicio, comparacao.atual.fim) > 62)
      ? "mes"
      : "dia";

  const [resumoAtual, resumoComparado, serie, pendenciasAbertas, resumoMesAtual] =
    await Promise.all([
      buscarResumoPeriodo({
        inicio: inicioIso(comparacao.atual.inicio),
        fimExclusivo: fimExclusivoIso(comparacao.atual.fim),
        lojas: lojasFiltro,
      }),
      buscarResumoPeriodo({
        inicio: inicioIso(periodoComparado.inicio),
        fimExclusivo: fimExclusivoIso(periodoComparado.fim),
        lojas: lojasFiltro,
      }),
      buscarSeriePeriodo({
        inicio: inicioIso(comparacao.atual.inicio),
        fimExclusivo: fimExclusivoIso(comparacao.atual.fim),
        granularidade: granularidadeSerie,
        lojas: lojasFiltro,
      }),
      listarPendenciasAbertas(),
      metaTotal
        ? buscarResumoPeriodo({
            inicio: `${mesAtualIso}T00:00:00-03:00`,
            fimExclusivo: `${somarDiasIso(resolverPeriodo("mes", hoje).fim, 1)}T00:00:00-03:00`,
            lojas: null,
          })
        : Promise.resolve(null),
    ]);

  const calculoMeta =
    metaTotal && resumoMesAtual
      ? calcularMetaDoMes({
          realizado: resumoMesAtual.faturamento_liquido,
          meta: metaTotal.faturamento,
          mesIso: mesAtualIso,
          hojeIso: hoje,
        })
      : null;
  const calculoMetaMargem =
    metaTotal && resumoMesAtual && !ehOperador && metaTotal.margem !== null
      ? calcularMetaDoMes({
          realizado: resumoMesAtual.margem ?? 0,
          meta: metaTotal.margem,
          mesIso: mesAtualIso,
          hojeIso: hoje,
        })
      : null;

  const variacaoFaturamento = variacaoBps(
    resumoAtual.faturamento_liquido,
    resumoComparado.faturamento_liquido,
  );
  const variacaoMargem = variacaoBps(
    resumoAtual.margem ?? 0,
    resumoComparado.margem ?? 0,
  );
  const variacaoPedidos = variacaoBps(
    resumoAtual.pedidos,
    resumoComparado.pedidos,
  );
  const variacaoTicket =
    resumoAtual.ticket_medio !== null && resumoComparado.ticket_medio !== null
      ? variacaoBps(resumoAtual.ticket_medio, resumoComparado.ticket_medio)
      : null;

  const maiorLiquidoPlataforma = Math.max(
    1,
    ...resumoAtual.por_plataforma.map((p) => p.faturamento_liquido),
  );
  const semDados =
    resumoAtual.pedidos === 0 && resumoAtual.cancelamentos === 0;

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Painel</h1>
      <p className="mt-1 text-sm text-tinta/60 tabular-nums">
        {formatarData(comparacao.atual.inicio)} –{" "}
        {formatarData(comparacao.atual.fim)} · comparado com{" "}
        {formatarData(periodoComparado.inicio)} –{" "}
        {formatarData(periodoComparado.fim)}
      </p>

      <form
        method="get"
        action="/painel"
        className="mt-4 grid gap-3 rounded-md border border-tinta/10 bg-superficie p-4 md:grid-cols-3"
      >
        <div>
          <label
            htmlFor="painel-periodo"
            className="text-sm font-medium text-tinta"
          >
            Período
          </label>
          <select
            id="painel-periodo"
            name="periodo"
            defaultValue={granularidade}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          >
            {Object.entries(rotulosGranularidade).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="painel-comparar"
            className="text-sm font-medium text-tinta"
          >
            Comparar com
          </label>
          <select
            id="painel-comparar"
            name="comparar"
            defaultValue={comparar}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          >
            <option value="anterior">Período anterior</option>
            <option value="ano_anterior">Mesmo período do ano anterior</option>
          </select>
        </div>
        <div>
          <label
            htmlFor="painel-plataforma"
            className="text-sm font-medium text-tinta"
          >
            Plataforma
          </label>
          <select
            id="painel-plataforma"
            name="plataforma"
            defaultValue={plataformaId}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          >
            <option value="">Todas</option>
            {plataformas.map((plataforma) => (
              <option key={plataforma.id} value={plataforma.id}>
                {plataforma.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="painel-loja"
            className="text-sm font-medium text-tinta"
          >
            Loja
          </label>
          <select
            id="painel-loja"
            name="loja"
            defaultValue={lojaId}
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
          <label htmlFor="painel-de" className="text-sm font-medium text-tinta">
            De (personalizado)
          </label>
          <input
            id="painel-de"
            name="de"
            type="date"
            defaultValue={comparacao.atual.inicio}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          />
        </div>
        <div>
          <label
            htmlFor="painel-ate"
            className="text-sm font-medium text-tinta"
          >
            Até (personalizado)
          </label>
          <input
            id="painel-ate"
            name="ate"
            type="date"
            defaultValue={comparacao.atual.fim}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          />
        </div>
        <button
          type="submit"
          className="flex min-h-11 items-center justify-center rounded-md bg-primaria px-4 font-semibold text-superficie hover:opacity-90 md:col-span-3 md:w-40"
        >
          Comparar
        </button>
      </form>

      <dl className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <CartaoIndicador
          rotulo="Faturamento líq."
          valor={formatarCentavos(resumoAtual.faturamento_liquido)}
          variacao={formatarVariacaoBps(variacaoFaturamento)}
          tomVariacao={tomDeVariacao(variacaoFaturamento)}
          anterior={formatarCentavos(resumoComparado.faturamento_liquido)}
        />
        {!ehOperador ? (
          <CartaoIndicador
            rotulo="Margem"
            valor={`${formatarComSinal(resumoAtual.margem ?? 0)}${
              resumoAtual.margem_pct_bps !== null
                ? ` (${formatarBps(resumoAtual.margem_pct_bps)})`
                : ""
            }`}
            variacao={formatarVariacaoPontosPercentuais(
              resumoAtual.margem_pct_bps,
              resumoComparado.margem_pct_bps,
            )}
            tomVariacao={tomDeVariacao(variacaoMargem)}
            anterior={formatarComSinal(resumoComparado.margem ?? 0)}
          />
        ) : null}
        <CartaoIndicador
          rotulo="Pedidos"
          valor={String(resumoAtual.pedidos)}
          variacao={formatarVariacaoBps(variacaoPedidos)}
          tomVariacao={tomDeVariacao(variacaoPedidos)}
          anterior={String(resumoComparado.pedidos)}
        />
        <CartaoIndicador
          rotulo="Ticket médio"
          valor={
            resumoAtual.ticket_medio !== null
              ? formatarCentavos(resumoAtual.ticket_medio)
              : "sem base"
          }
          variacao={formatarVariacaoBps(variacaoTicket)}
          tomVariacao={tomDeVariacao(variacaoTicket)}
          anterior={
            resumoComparado.ticket_medio !== null
              ? formatarCentavos(resumoComparado.ticket_medio)
              : "sem base"
          }
        />
      </dl>

      {metaTotal && calculoMeta ? (
        <section className="mt-4 rounded-md border border-tinta/10 bg-superficie p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-semibold text-tinta">Meta do mês</h2>
            <span className="text-tinta tabular-nums">
              {calculoMeta.percentualBps !== null
                ? formatarBps(calculoMeta.percentualBps)
                : "sem meta"}
            </span>
          </div>
          <div className="mt-2 h-2 rounded-md bg-fundo">
            <div
              className="h-2 rounded-md bg-primaria"
              style={{
                width: `${Math.min(100, Math.max(0, (calculoMeta.percentualBps ?? 0) / 100))}%`,
              }}
            />
          </div>
          <p className="mt-2 text-sm text-tinta/70 tabular-nums">
            falta {formatarCentavos(calculoMeta.falta)} · necessário{" "}
            {formatarCentavos(calculoMeta.necessarioPorDia)}/dia · projeção{" "}
            {formatarCentavos(calculoMeta.projecao)}
            {calculoMetaMargem && metaTotal.margem !== null
              ? ` · margem ${calculoMetaMargem.percentualBps !== null ? formatarBps(calculoMetaMargem.percentualBps) : "sem base"} da meta de ${formatarCentavos(metaTotal.margem)}`
              : ""}
          </p>
        </section>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="rounded-md border border-tinta/10 bg-superficie p-4 lg:col-span-2">
          <h2 className="font-semibold text-tinta">
            Evolução do faturamento líquido
          </h2>
          {semDados ? (
            <p className="mt-3 text-tinta/70">
              Sem dados no período selecionado.
            </p>
          ) : (
            <div className="mt-3">
              <GraficoEvolucao
                dados={serie}
                mostrarMargem={!ehOperador}
              />
            </div>
          )}
        </section>

        <section className="rounded-md border border-tinta/10 bg-superficie p-4">
          <h2 className="font-semibold text-tinta">Por plataforma</h2>
          {resumoAtual.por_plataforma.length === 0 ? (
            <p className="mt-3 text-tinta/70">
              Sem dados no período selecionado.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-4">
              {resumoAtual.por_plataforma.map((plataforma) => (
                <li key={plataforma.plataforma_id}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-tinta">
                      {plataforma.plataforma_nome}
                    </span>
                    <span className="text-tinta tabular-nums">
                      {formatarCentavos(plataforma.faturamento_liquido)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-md bg-fundo">
                    <div
                      className="h-2 rounded-md bg-primaria"
                      style={{
                        width: `${Math.max(
                          0,
                          (plataforma.faturamento_liquido /
                            maiorLiquidoPlataforma) *
                            100,
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-sm text-tinta/60 tabular-nums">
                    {!ehOperador && plataforma.margem !== null
                      ? `margem ${formatarComSinal(plataforma.margem)} · `
                      : ""}
                    {plataforma.pedidos} pedidos
                    {plataforma.dados_ate
                      ? ` · dados até ${formatarData(plataforma.dados_ate)}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="rounded-md border border-tinta/10 bg-superficie px-4 py-3">
          <dt className="text-sm text-tinta/70">Cancelamentos</dt>
          <dd className="mt-1 text-xl font-semibold text-tinta tabular-nums">
            {resumoAtual.cancelamentos}
          </dd>
        </div>
        <div className="rounded-md border border-tinta/10 bg-superficie px-4 py-3">
          <dt className="text-sm text-tinta/70">Devoluções</dt>
          <dd className="mt-1 text-xl font-semibold text-tinta tabular-nums">
            {resumoAtual.devolucoes}
          </dd>
        </div>
        <div className="rounded-md border border-tinta/10 bg-superficie px-4 py-3">
          <dt className="text-sm text-tinta/70">Pedidos com prejuízo</dt>
          <dd className="mt-1 text-xl font-semibold text-tinta tabular-nums">
            {ehOperador ? "Restrito" : resumoAtual.pedidos_prejuizo}
          </dd>
        </div>
        <div className="rounded-md border border-tinta/10 bg-superficie px-4 py-3">
          <dt className="text-sm text-tinta/70">Pendências abertas</dt>
          <dd className="mt-1 text-xl font-semibold text-tinta tabular-nums">
            <Link
              href="/pendencias"
              className="text-primaria underline-offset-4 hover:underline"
            >
              {pendenciasAbertas.length}
            </Link>
          </dd>
        </div>
      </dl>
    </>
  );
}
