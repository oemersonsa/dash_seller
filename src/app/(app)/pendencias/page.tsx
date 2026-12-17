import { AcoesPendencia } from "@/features/pendencias/components/acoes-pendencia";
import { listarPendenciasAbertas } from "@/features/pendencias/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { formatarDataHora } from "@/lib/formatacao";

const rotulosTipo: Record<string, string> = {
  sku_sem_vinculo: "SKU sem vínculo",
  sem_custo: "Sem custo",
  conflito_status: "Conflito de status",
};

export default async function PaginaPendencias() {
  const atual = await buscarPerfilAtual();
  const podeResolver =
    atual?.papel === "admin" ||
    atual?.papel === "gerente" ||
    atual?.papel === "operador";
  const pendencias = await listarPendenciasAbertas();

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Pendências</h1>
      <p className="mt-2 text-tinta/70">
        Problemas encontrados na importação, aguardando resolução.
      </p>

      {pendencias.length === 0 ? (
        <p className="mt-6 text-tinta/70">Nenhuma pendência aberta.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {pendencias.map((pendencia) => (
            <li
              key={pendencia.id}
              className="flex flex-col gap-3 rounded-md border border-tinta/10 bg-superficie p-4"
            >
              <div>
                <p className="font-semibold text-tinta">
                  {rotulosTipo[pendencia.tipo] ?? pendencia.tipo}
                </p>
                <p className="mt-1 text-tinta">{pendencia.detalhe}</p>
                <p className="mt-1 text-sm text-tinta/70">
                  Pedido {pendencia.pedidoNumero}
                  {pendencia.lojaNome ? ` · ${pendencia.lojaNome}` : ""} ·
                  aberto em {formatarDataHora(pendencia.criadoEm)}
                </p>
              </div>
              <AcoesPendencia
                pendenciaId={pendencia.id}
                tipo={pendencia.tipo}
                podeResolver={podeResolver}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
