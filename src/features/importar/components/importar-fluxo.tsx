"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alerta, BotaoEnviar } from "@/components/formulario";
import type { ResultadoLeituraArquivo } from "@/importadores/tipos";
import {
  confirmarImportacao,
  criarPrevisualizacao,
  type LinhaPreview,
} from "../actions";

type LojaOpcao = { id: string; nome: string; plataformaNome: string };

type Previa = {
  importacaoId: string;
  contagens: {
    total: number;
    novos: number;
    atualizados: number;
    iguais: number;
    erros: number;
  };
  linhas: LinhaPreview[];
};

const rotulosResultado: Record<string, string> = {
  novo: "Novo",
  atualizado: "Atualizado",
  igual: "Igual",
  erro: "Erro",
};

async function lerArquivoNoTrabalhador(
  arquivo: File,
): Promise<{ buffer: ArrayBuffer; leitura: ResultadoLeituraArquivo }> {
  const buffer = await arquivo.arrayBuffer();
  const trabalhador = new Worker(
    new URL("../../../importadores/ler-arquivo.worker", import.meta.url),
    { type: "module" },
  );
  try {
    const leitura = await new Promise<ResultadoLeituraArquivo>(
      (resolve, reject) => {
        trabalhador.onmessage = (
          evento: MessageEvent<ResultadoLeituraArquivo>,
        ) => resolve(evento.data);
        trabalhador.onerror = () =>
          reject(new Error("Falha ao ler o arquivo no navegador."));
        trabalhador.postMessage({ buffer });
      },
    );
    return { buffer, leitura };
  } finally {
    trabalhador.terminate();
  }
}

async function resumoSha256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function ImportarFluxo({ lojas }: { lojas: LojaOpcao[] }) {
  const roteador = useRouter();
  const [lojaId, setLojaId] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [confirmado, setConfirmado] = useState<string | null>(null);

  async function prepararPrevia() {
    if (!lojaId) {
      setErro("Escolha a loja.");
      return;
    }
    if (!arquivo) {
      setErro("Escolha o arquivo da planilha.");
      return;
    }
    setErro(null);
    setOcupado(true);
    try {
      const { buffer, leitura } = await lerArquivoNoTrabalhador(arquivo);
      if (!leitura.ok) {
        setErro(leitura.erro);
        return;
      }
      const resultado = await criarPrevisualizacao({
        lojaId,
        relatorio: leitura.relatorio,
        arquivoHash: await resumoSha256(buffer),
        nomeArquivo: arquivo.name,
        linhas: leitura.linhas,
      });
      if (!resultado.ok) {
        setErro(resultado.erro);
        return;
      }
      setPrevia(resultado.dados);
    } catch {
      setErro("Não foi possível ler o arquivo. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  async function confirmar() {
    if (!previa) return;
    setErro(null);
    setOcupado(true);
    try {
      const resultado = await confirmarImportacao({
        importacaoId: previa.importacaoId,
      });
      if (!resultado.ok) {
        setErro(resultado.erro);
        return;
      }
      setConfirmado(
        `Importação confirmada: ${resultado.dados.aplicados} linha(s) aplicada(s).`,
      );
      setPrevia(null);
      roteador.refresh();
    } finally {
      setOcupado(false);
    }
  }

  function reiniciar() {
    setArquivo(null);
    setPrevia(null);
    setConfirmado(null);
    setErro(null);
  }

  if (confirmado) {
    return (
      <div className="flex flex-col gap-4">
        <Alerta tipo="sucesso">{confirmado}</Alerta>
        <button
          type="button"
          onClick={reiniciar}
          className="flex min-h-11 items-center justify-center rounded-md border border-tinta/20 bg-superficie px-4 font-medium text-tinta hover:bg-fundo"
        >
          Importar outro arquivo
        </button>
      </div>
    );
  }

  if (previa) {
    const podeConfirmar =
      previa.contagens.novos + previa.contagens.atualizados > 0;
    return (
      <div className="flex flex-col gap-4">
        <h2 className="font-semibold text-tinta">Prévia da importação</h2>
        {erro ? <Alerta tipo="erro">{erro}</Alerta> : null}
        <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {[
            ["Novos", previa.contagens.novos, "text-primaria"],
            ["Atualizados", previa.contagens.atualizados, "text-atencao"],
            ["Iguais", previa.contagens.iguais, "text-positivo"],
            ["Com erro", previa.contagens.erros, "text-negativo"],
          ].map(([rotulo, valor, classe]) => (
            <div
              key={rotulo as string}
              className="rounded-md border border-tinta/10 bg-superficie px-3 py-2"
            >
              <dt className="text-sm text-tinta/70">{rotulo}</dt>
              <dd className={`text-lg font-semibold tabular-nums ${classe}`}>
                {valor}
              </dd>
            </div>
          ))}
        </dl>
        {previa.contagens.erros > 0 ? (
          <p className="text-sm text-tinta/70">
            Linhas com erro são ignoradas na confirmação.
          </p>
        ) : null}
        <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {previa.linhas.map((linha) => (
            <li
              key={linha.numero}
              className="flex flex-wrap items-baseline gap-2 rounded-md border border-tinta/10 bg-superficie px-3 py-2 text-sm"
            >
              <span className="text-tinta/60 tabular-nums">
                linha {linha.numero}
              </span>
              <span className="font-medium text-tinta">
                {linha.numeroExterno || "—"}
              </span>
              <span className="text-tinta/70">
                {rotulosResultado[linha.resultado] ?? linha.resultado}
              </span>
              {linha.erro ? (
                <span className="text-negativo">{linha.erro}</span>
              ) : null}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={confirmar}
            disabled={!podeConfirmar || ocupado}
            className="flex min-h-11 flex-1 items-center justify-center rounded-md bg-primaria px-4 font-semibold text-superficie hover:opacity-90 disabled:opacity-60"
          >
            {ocupado ? "Confirmando..." : "Confirmar importação"}
          </button>
          <button
            type="button"
            onClick={reiniciar}
            disabled={ocupado}
            className="flex min-h-11 items-center justify-center rounded-md border border-tinta/20 bg-superficie px-4 font-medium text-tinta hover:bg-fundo"
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        void prepararPrevia();
      }}
    >
      <h2 className="font-semibold text-tinta">1. Arquivo</h2>
      {erro ? <Alerta tipo="erro">{erro}</Alerta> : null}
      <div>
        <label
          htmlFor="importar-loja"
          className="text-sm font-medium text-tinta"
        >
          Loja
        </label>
        <select
          id="importar-loja"
          value={lojaId}
          onChange={(evento) => setLojaId(evento.target.value)}
          required
          className="mt-1 flex min-h-11 w-full rounded-md border border-tinta/20 bg-superficie px-3 text-tinta"
        >
          <option value="" disabled>
            Selecione a loja
          </option>
          {lojas.map((loja) => (
            <option key={loja.id} value={loja.id}>
              {loja.plataformaNome} · {loja.nome}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor="importar-arquivo"
          className="text-sm font-medium text-tinta"
        >
          Planilha (.xlsx ou .csv)
        </label>
        <input
          id="importar-arquivo"
          type="file"
          accept=".xlsx,.csv"
          required
          onChange={(evento) =>
            setArquivo(evento.target.files?.[0] ?? null)
          }
          className="mt-1 flex min-h-11 w-full items-center rounded-md border border-tinta/20 bg-superficie px-3 py-2 text-tinta"
        />
        <p className="mt-1 text-sm text-tinta/60">
          O arquivo é lido no seu navegador; só os dados da venda saem
          dele — nada de comprador.
        </p>
      </div>
      <BotaoEnviar
        rotulo="Ler arquivo e gerar prévia"
        rotuloPendente="Lendo..."
        pendente={ocupado}
      />
    </form>
  );
}

