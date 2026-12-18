import { formatarBps, formatarCentavos } from "@/domain/dinheiro";
import { papelEditaCatalogo, papelVeCusto } from "@/domain/papeis";
import { alternarLoja, alternarProduto } from "@/features/produtos/actions";
import { AlternarAtivo } from "@/features/produtos/components/alternar-ativo";
import { FormularioCusto } from "@/features/produtos/components/formulario-custo";
import { FormularioImposto } from "@/features/produtos/components/formulario-imposto";
import { FormularioLoja } from "@/features/produtos/components/formulario-loja";
import { FormularioPlataforma } from "@/features/produtos/components/formulario-plataforma";
import { FormularioProduto } from "@/features/produtos/components/formulario-produto";
import { FormularioSku } from "@/features/produtos/components/formulario-sku";
import {
  listarCustos,
  listarImpostos,
  listarLojas,
  listarPlataformas,
  listarProdutos,
  listarSkus,
} from "@/features/produtos/queries";
import { contarPendenciasAbertas } from "@/features/pendencias/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { formatarData } from "@/lib/formatacao";

function hojeIso() {
  return new Date().toISOString().slice(0, 10);
}

function TituloSecao({ children }: { children: string }) {
  return (
    <h2 className="text-lg font-semibold text-tinta">{children}</h2>
  );
}

export default async function PaginaProdutos() {
  const atual = await buscarPerfilAtual();
  const podeEditar = atual ? papelEditaCatalogo(atual.papel) : false;
  const podeVerCustos = atual ? papelVeCusto(atual.papel) : false;

  const [plataformas, lojas, produtos, skus, impostos, skusSemVinculo] =
    await Promise.all([
      listarPlataformas(),
      listarLojas(),
      listarProdutos(),
      listarSkus(),
      listarImpostos(),
      contarPendenciasAbertas("sku_sem_vinculo"),
    ]);
  const custos = podeVerCustos ? await listarCustos() : [];
  const custosPorProduto = new Map<string, typeof custos>();
  for (const custo of custos) {
    const lista = custosPorProduto.get(custo.produto_id) ?? [];
    lista.push(custo);
    custosPorProduto.set(custo.produto_id, lista);
  }

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Produtos</h1>
      <p className="mt-2 text-tinta/70">
        Plataformas, lojas, produtos, SKUs, custos e impostos.
      </p>

      {skusSemVinculo > 0 ? (
        <p
          role="alert"
          className="mt-4 rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao"
        >
          {skusSemVinculo} SKU(s) sem vínculo aguardando resolução em{" "}
          <a
            href="/pendencias"
            className="font-medium underline underline-offset-4"
          >
            Pendências
          </a>
          .
        </p>
      ) : null}

      {podeEditar ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <FormularioPlataforma />
          <FormularioLoja plataformas={plataformas} />
          <FormularioProduto />
          <FormularioSku lojas={lojas} produtos={produtos} />
        </div>
      ) : null}

      <section className="mt-8 flex flex-col gap-3">
        <TituloSecao>Plataformas</TituloSecao>
        {plataformas.length === 0 ? (
          <p className="text-tinta/70">Nenhuma plataforma cadastrada.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {plataformas.map((plataforma) => (
              <li
                key={plataforma.id}
                className="rounded-md border border-tinta/10 bg-superficie px-4 py-3"
              >
                <span className="font-medium text-tinta">
                  {plataforma.nome}
                </span>{" "}
                <span className="text-sm text-tinta/60">
                  ({plataforma.slug})
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <TituloSecao>Lojas</TituloSecao>
        {lojas.length === 0 ? (
          <p className="text-tinta/70">Nenhuma loja cadastrada.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {lojas.map((loja) => (
              <li
                key={loja.id}
                className="flex flex-col gap-2 rounded-md border border-tinta/10 bg-superficie px-4 py-3 md:flex-row md:items-center md:justify-between"
              >
                <span>
                  <span className="font-medium text-tinta">{loja.nome}</span>{" "}
                  <span className="text-sm text-tinta/60">
                    · {loja.plataformaNome} ·{" "}
                    {loja.ativa ? "Ativa" : "Inativa"}
                  </span>
                </span>
                {podeEditar ? (
                  <AlternarAtivo
                    acao={alternarLoja}
                    id={loja.id}
                    ativo={loja.ativa}
                    rotulo="loja"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <TituloSecao>Produtos</TituloSecao>
        {produtos.length === 0 ? (
          <p className="text-tinta/70">Nenhum produto cadastrado.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {produtos.map((produto) => (
              <li
                key={produto.id}
                className="flex flex-col gap-2 rounded-md border border-tinta/10 bg-superficie px-4 py-3 md:flex-row md:items-center md:justify-between"
              >
                <span>
                  <span className="font-medium text-tinta">
                    {produto.sku_interno}
                  </span>{" "}
                  <span className="text-sm text-tinta/70">· {produto.nome}</span>{" "}
                  <span className="text-sm text-tinta/60">
                    · {produto.ativo ? "Ativo" : "Inativo"}
                  </span>
                </span>
                {podeEditar ? (
                  <AlternarAtivo
                    acao={alternarProduto}
                    id={produto.id}
                    ativo={produto.ativo}
                    rotulo="produto"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <TituloSecao>SKUs das plataformas</TituloSecao>
        <p className="text-sm text-tinta/60">
          Sem vínculo exato, a importação usa o modelo antes do primeiro
          traço (ex.: VC-AZM-M → VC) e registra o vínculo sozinha.
        </p>
        {skus.length === 0 ? (
          <p className="text-tinta/70">Nenhum SKU vinculado.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {skus.map((sku) => (
              <li
                key={sku.id}
                className="rounded-md border border-tinta/10 bg-superficie px-4 py-3"
              >
                <span className="font-medium text-tinta">{sku.skuExterno}</span>{" "}
                <span className="text-sm text-tinta/70">
                  · {sku.lojaNome} → {sku.skuInterno} · {sku.produtoNome}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <TituloSecao>Custos por produto</TituloSecao>
        {podeVerCustos ? (
          <>
            {podeEditar ? (
              <div className="max-w-md">
                <FormularioCusto produtos={produtos} hoje={hojeIso()} />
              </div>
            ) : null}
            {produtos.length === 0 ? (
              <p className="text-tinta/70">Nenhum produto cadastrado.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {produtos.map((produto) => {
                  const lista = custosPorProduto.get(produto.id) ?? [];
                  return (
                    <li
                      key={produto.id}
                      className="rounded-md border border-tinta/10 bg-superficie px-4 py-3"
                    >
                      <p className="font-medium text-tinta">
                        {produto.sku_interno} · {produto.nome}
                      </p>
                      {lista.length === 0 ? (
                        <p className="mt-1 text-sm text-atencao">
                          Sem custo cadastrado.
                        </p>
                      ) : (
                        <ul className="mt-2 flex flex-col gap-1">
                          {lista.map((custo) => (
                            <li
                              key={custo.id}
                              className="flex flex-wrap justify-between gap-2 text-sm text-tinta tabular-nums"
                            >
                              <span>
                                desde {formatarData(custo.vigente_desde)}
                              </span>
                              <span>
                                custo {formatarCentavos(custo.custo)} ·
                                embalagem {formatarCentavos(custo.embalagem)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : (
          <p className="rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao">
            Custos não são exibidos para o seu perfil.
          </p>
        )}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <TituloSecao>Impostos</TituloSecao>
        {podeEditar ? (
          <div className="max-w-md">
            <FormularioImposto hoje={hojeIso()} />
          </div>
        ) : null}
        {impostos.length === 0 ? (
          <p className="text-tinta/70">Nenhuma alíquota cadastrada.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {impostos.map((imposto) => (
              <li
                key={imposto.id}
                className="flex justify-between rounded-md border border-tinta/10 bg-superficie px-4 py-3"
              >
                <span className="text-tinta">
                  desde {formatarData(imposto.vigente_desde)}
                </span>
                <span className="font-medium text-tinta tabular-nums">
                  {formatarBps(imposto.aliquota_bps)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
