import * as XLSX from "xlsx";
import { adaptadores } from "./adaptadores";
import type {
  Importador,
  LinhaImportacao,
  RegistroCanonico,
  ResultadoLeituraArquivo,
} from "./tipos";

// Roda no navegador: o arquivo bruto nunca sai da maquina do usuario;
// daqui so voltam os registros canonicos (ou o erro) de cada linha.

type Entrada = { buffer: ArrayBuffer };

function mesclarRegistros(
  destino: RegistroCanonico,
  origem: RegistroCanonico,
) {
  for (const item of origem.itens) {
    const existente = destino.itens.find(
      (i) => i.chave_item === item.chave_item,
    );
    if (existente) {
      existente.quantidade += item.quantidade;
    } else {
      destino.itens.push({ ...item });
    }
  }
  for (const lancamento of origem.lancamentos) {
    const existente = destino.lancamentos.find(
      (l) =>
        l.tipo === lancamento.tipo &&
        l.origem === lancamento.origem &&
        l.chave_origem === lancamento.chave_origem,
    );
    if (existente) {
      existente.valor += lancamento.valor;
    } else {
      destino.lancamentos.push({ ...lancamento });
    }
  }
}

function lerArquivo(buffer: ArrayBuffer): ResultadoLeituraArquivo {
  const workbook = XLSX.read(new Uint8Array(buffer), {
    type: "array",
    cellDates: true,
  });
  const primeiraAba = workbook.SheetNames[0];
  if (!primeiraAba) {
    return { ok: false, erro: "Arquivo sem abas." };
  }

  const linhasBrutas = XLSX.utils.sheet_to_json<unknown[]>(
    workbook.Sheets[primeiraAba],
    { header: 1, defval: null },
  );

  let adaptador: Importador | null = null;
  let indiceCabecalho = -1;
  for (const candidato of adaptadores) {
    const indice = candidato.localizarCabecalho
      ? candidato.localizarCabecalho(linhasBrutas)
      : 0;
    if (indice < 0) continue;
    const cabecalhos = (linhasBrutas[indice] ?? []).map((celula) =>
      String(celula ?? "").trim(),
    );
    if (candidato.detectar(cabecalhos)) {
      adaptador = candidato;
      indiceCabecalho = indice;
      break;
    }
  }
  if (!adaptador) {
    return {
      ok: false,
      erro:
        "Cabeçalhos não reconhecidos. Esperado o relatório de vendas do Mercado Livre.",
    };
  }

  const cabecalhos = (linhasBrutas[indiceCabecalho] ?? []).map((celula) =>
    String(celula ?? "").trim(),
  );

  const porNumero = new Map<string, { numero: number; registro: RegistroCanonico }>();
  const linhas: LinhaImportacao[] = [];

  const primeiraLinhaDados =
    indiceCabecalho + 1 + (adaptador.linhasParaPularAposCabecalho ?? 0);
  for (let i = primeiraLinhaDados; i < linhasBrutas.length; i++) {
    const bruta = linhasBrutas[i];
    if (bruta.every((celula) => celula === null || celula === "")) {
      continue;
    }
    const numero = i + 1;
    const registroLinha: Record<string, unknown> = {};
    cabecalhos.forEach((cabecalho, coluna) => {
      // Primeiro cabecalho vence: nomes repetidos (ex.: "Unidades")
      // ficam com a primeira ocorrencia, que e a coluna da venda.
      if (cabecalho !== "" && !(cabecalho in registroLinha)) {
        registroLinha[cabecalho] = bruta[coluna] ?? null;
      }
    });

    const resultado = adaptador.normalizar(registroLinha);
    if (!resultado.ok) {
      linhas.push({ numero, erro: resultado.erro });
      continue;
    }

    for (const registro of resultado.dados) {
      const numeroExterno = registro.pedido.numero_externo;
      const existente = porNumero.get(numeroExterno);
      if (existente) {
        mesclarRegistros(existente.registro, registro);
      } else {
        porNumero.set(numeroExterno, { numero, registro });
      }
    }
  }

  for (const { numero, registro } of porNumero.values()) {
    linhas.push({ numero, ...registro });
  }
  linhas.sort((a, b) => a.numero - b.numero);

  return {
    ok: true,
    plataforma: adaptador.plataforma,
    relatorio: adaptador.relatorio,
    versao: adaptador.versao,
    linhas,
  };
}

self.addEventListener("message", (evento: MessageEvent<Entrada>) => {
  try {
    self.postMessage(lerArquivo(evento.data.buffer));
  } catch (erro) {
    const mensagem =
      erro instanceof Error ? erro.message : "Não foi possível ler o arquivo.";
    self.postMessage({ ok: false, erro: mensagem } satisfies ResultadoLeituraArquivo);
  }
});
