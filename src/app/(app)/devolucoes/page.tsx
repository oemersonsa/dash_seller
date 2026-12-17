import { rotulosStatusPedido } from "@/domain/status";
import { FormularioCancelamento } from "@/features/devolucoes/components/formulario-cancelamento";
import { FormularioConcluir } from "@/features/devolucoes/components/formulario-concluir";
import { FormularioDevolucao } from "@/features/devolucoes/components/formulario-devolucao";
import {
  listarCancelamentos,
  listarDevolucoes,
  listarOpcoesRegistro,
} from "@/features/devolucoes/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { formatarData } from "@/lib/formatacao";

const rotulosCondicao: Record<string, string> = {
  revendavel: "Revendável",
  perda: "Perda",
};

function rotuloStatus(status: string) {
  return rotulosStatusPedido[status as keyof typeof rotulosStatusPedido] ??
    status;
}

export default async function PaginaDevolucoes() {
  const atual = await buscarPerfilAtual();
  const podeOperar =
    atual?.papel === "admin" ||
    atual?.papel === "gerente" ||
    atual?.papel === "operador";

  const [devolucoes, cancelamentos, opcoes] = await Promise.all([
    listarDevolucoes(),
    listarCancelamentos(),
    listarOpcoesRegistro(),
  ]);

  const hoje = new Date().toISOString().slice(0, 10);
  const abertas = devolucoes.filter((d) => d.dataConclusao === null);
  const concluidas = devolucoes.filter((d) => d.dataConclusao !== null);
  const opcoesDevolucao = opcoes.filter((opcao) => opcao.status !== "cancelado");
  const opcoesCancelamento = opcoes.filter(
    (opcao) => opcao.status !== "cancelado" && opcao.status !== "devolvido",
  );

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">
        Devoluções e cancelamentos
      </h1>
      <p className="mt-2 text-tinta/70">
        Registre a devolução de itens, conclua com a condição do produto
        e cancele pedidos. Status e margem acompanham na hora.
      </p>

      {podeOperar ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <FormularioDevolucao opcoes={opcoesDevolucao} hoje={hoje} />
          <FormularioCancelamento
            opcoes={opcoesCancelamento}
            hoje={hoje}
          />
        </div>
      ) : null}

      <section className="mt-8 flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-tinta">
          Devoluções em aberto
        </h2>
        {abertas.length === 0 ? (
          <p className="text-tinta/70">Nenhuma devolução em aberto.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {abertas.map((devolucao) => (
              <li
                key={devolucao.id}
                className="flex flex-col gap-3 rounded-md border border-tinta/10 bg-superficie p-4"
              >
                <div>
                  <p className="font-medium text-tinta">
                    Pedido {devolucao.pedidoNumero} · {devolucao.skuExterno} ·
                    qtd. {devolucao.quantidade}
                  </p>
                  <p className="mt-1 text-sm text-tinta/70">
                    {devolucao.lojaNome} · aberto em{" "}
                    {formatarData(devolucao.dataAbertura)} ·{" "}
                    {rotuloStatus(devolucao.pedidoStatus)} — {devolucao.motivo}
                  </p>
                </div>
                {podeOperar ? (
                  <FormularioConcluir
                    devolucaoId={devolucao.id}
                    hoje={hoje}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-tinta">Concluídas</h2>
        {concluidas.length === 0 ? (
          <p className="text-tinta/70">Nenhuma devolução concluída.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {concluidas.map((devolucao) => (
              <li
                key={devolucao.id}
                className="rounded-md border border-tinta/10 bg-superficie px-4 py-3"
              >
                <span className="font-medium text-tinta">
                  Pedido {devolucao.pedidoNumero} · {devolucao.skuExterno} ·
                  qtd. {devolucao.quantidade}
                </span>{" "}
                <span className="text-sm text-tinta/70">
                  · {rotuloStatus(devolucao.pedidoStatus)} ·{" "}
                  {devolucao.condicao
                    ? rotulosCondicao[devolucao.condicao]
                    : ""}{" "}
                  · concluída em{" "}
                  {devolucao.dataConclusao
                    ? formatarData(devolucao.dataConclusao)
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-tinta">Cancelamentos</h2>
        {cancelamentos.length === 0 ? (
          <p className="text-tinta/70">Nenhum cancelamento registrado.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {cancelamentos.map((cancelamento) => (
              <li
                key={cancelamento.id}
                className="rounded-md border border-tinta/10 bg-superficie px-4 py-3"
              >
                <span className="font-medium text-tinta">
                  Pedido {cancelamento.pedidoNumero}
                </span>{" "}
                <span className="text-sm text-tinta/70">
                  · {cancelamento.lojaNome} ·{" "}
                  {formatarData(cancelamento.data)} ·{" "}
                  {cancelamento.motivo}
                  {cancelamento.responsavelNome
                    ? ` · por ${cancelamento.responsavelNome}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
