import { BotaoDesfazer } from "@/features/importar/components/botao-desfazer";
import { ImportarFluxo } from "@/features/importar/components/importar-fluxo";
import { listarUltimasImportacoes } from "@/features/importar/queries";
import {
  listarLojas,
  listarPlataformas,
} from "@/features/produtos/queries";
import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { formatarDataHora } from "@/lib/formatacao";

const rotulosStatus: Record<string, string> = {
  previsualizada: "Pré-visualizada",
  confirmada: "Confirmada",
  desfeita: "Desfeita",
};

export default async function PaginaImportar() {
  const atual = await buscarPerfilAtual();

  if (!atual || atual.papel === "leitor") {
    return (
      <>
        <h1 className="text-2xl font-semibold text-tinta">Importar</h1>
        <p
          role="alert"
          className="mt-4 rounded-md border border-atencao bg-superficie px-3 py-2 text-sm text-atencao"
        >
          Sem permissão: leitores não importam planilhas.
        </p>
      </>
    );
  }

  const [plataformas, todasLojas, recentes] = await Promise.all([
    listarPlataformas(),
    listarLojas(),
    listarUltimasImportacoes(),
  ]);
  const nomePlataforma = new Map(plataformas.map((p) => [p.id, p.nome]));
  const lojas = todasLojas
    .filter((loja) => loja.ativa)
    .map((loja) => ({
      id: loja.id,
      nome: loja.nome,
      plataformaNome:
        nomePlataforma.get(loja.plataforma_id) ?? loja.plataformaNome,
    }));
  const ultimaConfirmadaId = recentes.find(
    (importacao) => importacao.status === "confirmada",
  )?.id;

  return (
    <>
      <h1 className="text-2xl font-semibold text-tinta">Importar</h1>
      <p className="mt-2 text-tinta/70">
        Envie o relatório de vendas (Mercado Livre, Shopee, TikTok,
        SHEIN ou Loja Integrada): o arquivo é lido no navegador, você
        confere a prévia e confirma.
      </p>

      <section className="mt-6 max-w-2xl rounded-md border border-tinta/10 bg-superficie p-4">
        <ImportarFluxo lojas={lojas} />
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-tinta">
          Importações recentes
        </h2>
        {recentes.length === 0 ? (
          <p className="text-tinta/70">
            Nenhuma importação ainda. Importe sua primeira planilha
            acima.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {recentes.map((importacao) => (
              <li
                key={importacao.id}
                className="flex flex-col gap-2 rounded-md border border-tinta/10 bg-superficie px-4 py-3"
              >
                <span>
                  <span className="font-medium text-tinta">
                    {importacao.nomeArquivo || "arquivo"}
                  </span>{" "}
                  <span className="text-sm text-tinta/70">
                    · {importacao.plataformaNome} · {importacao.lojaNome} ·{" "}
                    {importacao.relatorio} ·{" "}
                    {rotulosStatus[importacao.status] ?? importacao.status} ·
                    atualizado em{" "}
                    {formatarDataHora(
                      importacao.aplicadoEm ?? importacao.criadoEm,
                    )}
                  </span>
                </span>
                {importacao.id === ultimaConfirmadaId ? (
                  <BotaoDesfazer importacaoId={importacao.id} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
