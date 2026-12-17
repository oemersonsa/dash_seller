import { formatarBps, formatarCentavos } from "@/domain/dinheiro";
import { calcularMetaDoMes } from "@/domain/metas";
import { papelEditaCatalogo, papelVeCusto } from "@/domain/papeis";
import { hojeEmSaoPaulo, resolverPeriodo, somarDiasIso } from "@/domain/periodos";
import { FormularioMeta } from "@/features/metas/components/formulario-meta";
import { listarMetasDoMes } from "@/features/metas/queries";
import { buscarResumoPeriodo } from "@/features/painel/queries";
import { listarLojas, listarPlataformas } from "@/features/produtos/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";

export default async function PaginaMetas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const hoje = hojeEmSaoPaulo();
  const mesAtualIso = resolverPeriodo("mes", hoje).inicio;

  const mesParam = Array.isArray(params.mes) ? params.mes[0] : params.mes;
  const mesIso =
    mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam)
      ? `${mesParam}-01`
      : mesAtualIso;
  const periodoMes = resolverPeriodo("mes", mesIso);
  const ehMesAtual = mesIso === mesAtualIso;

  const atual = await buscarPerfilAtual();
  const podeEditar = atual ? papelEditaCatalogo(atual.papel) : false;
  const podeVerMargem = atual ? papelVeCusto(atual.papel) : false;

  const [metas, plataformas, lojas] = await Promise.all([
    listarMetasDoMes(mesIso),
    listarPlataformas(),
    listarLojas(),
  ]);

  const inicioIso = `${periodoMes.inicio}T00:00:00-03:00`;
  const fimExclusivoIso = `${somarDiasIso(periodoMes.fim, 1)}T00:00:00-03:00`;

  const metasComRealizado = await Promise.all(
    metas.map(async (meta) => {
      const lojasDoEscopo = meta.plataformaId
        ? lojas
            .filter((loja) => loja.plataforma_id === meta.plataformaId)
            .map((loja) => loja.id)
        : null;
      const resumo = await buscarResumoPeriodo({
        inicio: inicioIso,
        fimExclusivo: fimExclusivoIso,
        lojas: lojasDoEscopo,
      });
      return { meta, resumo };
    }),
  );

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Metas</h1>
      <p className="mt-2 text-tinta/70">
        Metas mensais de faturamento líquido (e de margem, quando
        definida), total e por plataforma.
      </p>

      <form
        method="get"
        action="/metas"
        className="mt-4 flex max-w-xs flex-col gap-3"
      >
        <div>
          <label htmlFor="metas-mes" className="text-sm font-medium text-tinta">
            Mês
          </label>
          <input
            id="metas-mes"
            name="mes"
            type="month"
            required
            defaultValue={mesIso.slice(0, 7)}
            className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
          />
        </div>
        <button
          type="submit"
          className="flex min-h-11 items-center justify-center rounded-md bg-primaria px-4 font-semibold text-superficie hover:opacity-90"
        >
          Ver mês
        </button>
      </form>

      {podeEditar ? (
        <div className="mt-6 max-w-md">
          <FormularioMeta
            mesIso={mesIso}
            plataformas={plataformas}
            metasExistentes={metas}
          />
        </div>
      ) : null}

      <section className="mt-8 flex flex-col gap-3">
        {metasComRealizado.length === 0 ? (
          <p className="text-tinta/70">
            Nenhuma meta definida para este mês.
            {podeEditar ? " Defina a primeira no formulário acima." : ""}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {metasComRealizado.map(({ meta, resumo }) => {
              const calculo = calcularMetaDoMes({
                realizado: resumo.faturamento_liquido,
                meta: meta.faturamento,
                mesIso,
                hojeIso: hoje,
              });
              const calculoMargem =
                podeVerMargem && meta.margem !== null
                  ? calcularMetaDoMes({
                      realizado: resumo.margem ?? 0,
                      meta: meta.margem,
                      mesIso,
                      hojeIso: hoje,
                    })
                  : null;
              const percentual = calculo.percentualBps ?? 0;
              return (
                <li
                  key={meta.id}
                  className="rounded-md border border-tinta/10 bg-superficie p-4"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-tinta">
                      {meta.plataformaNome ?? "Total"}
                    </h3>
                    <span className="text-tinta tabular-nums">
                      {calculo.percentualBps !== null
                        ? formatarBps(calculo.percentualBps)
                        : "sem meta"}
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-md bg-fundo">
                    <div
                      className="h-2 rounded-md bg-primaria"
                      style={{
                        width: `${Math.min(100, Math.max(0, percentual / 100))}%`,
                      }}
                    />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                    <div>
                      <dt className="text-tinta/60">Realizado</dt>
                      <dd className="font-medium text-tinta tabular-nums">
                        {formatarCentavos(resumo.faturamento_liquido)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-tinta/60">Meta</dt>
                      <dd className="font-medium text-tinta tabular-nums">
                        {formatarCentavos(meta.faturamento)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-tinta/60">Falta</dt>
                      <dd className="font-medium text-tinta tabular-nums">
                        {formatarCentavos(calculo.falta)}
                      </dd>
                    </div>
                    {ehMesAtual ? (
                      <>
                        <div>
                          <dt className="text-tinta/60">Necessário/dia</dt>
                          <dd className="font-medium text-tinta tabular-nums">
                            {formatarCentavos(calculo.necessarioPorDia)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-tinta/60">Projeção</dt>
                          <dd className="font-medium text-tinta tabular-nums">
                            {formatarCentavos(calculo.projecao)}
                          </dd>
                        </div>
                      </>
                    ) : null}
                    {calculoMargem && meta.margem !== null ? (
                      <>
                        <div>
                          <dt className="text-tinta/60">Margem realizada</dt>
                          <dd className="font-medium text-tinta tabular-nums">
                            {formatarCentavos(resumo.margem ?? 0)} (
                            {calculoMargem.percentualBps !== null
                              ? formatarBps(calculoMargem.percentualBps)
                              : "sem meta"}
                            )
                          </dd>
                        </div>
                        <div>
                          <dt className="text-tinta/60">Meta de margem</dt>
                          <dd className="font-medium text-tinta tabular-nums">
                            {formatarCentavos(meta.margem)}
                          </dd>
                        </div>
                      </>
                    ) : null}
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
