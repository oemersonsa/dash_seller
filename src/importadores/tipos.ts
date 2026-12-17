import type { StatusPedido, TipoLancamento } from "@/domain/status";

// Contrato do adaptador (docs/02-arquitetura.md).
export type Resultado<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: string };

export type PedidoCanonico = {
  numero_externo: string;
  data_venda: string;
  status: StatusPedido;
  imposto_bps: number | null;
  qualidade: string | null;
};

export type ItemCanonico = {
  chave_item: string;
  produto_id: string | null;
  sku_externo: string;
  quantidade: number;
  preco_unit: number;
  custo_unit: number | null;
  embalagem_unit: number | null;
};

export type LancamentoCanonico = {
  tipo: TipoLancamento;
  valor: number;
  data: string;
  origem: string;
  chave_origem: string;
};

export type RegistroCanonico = {
  pedido: PedidoCanonico;
  itens: ItemCanonico[];
  lancamentos: LancamentoCanonico[];
};

export type LinhaImportacao =
  | ({ numero: number } & RegistroCanonico)
  | { numero: number; erro: string };

export interface Importador {
  plataforma: string;
  relatorio: "vendas" | "financeiro" | "devolucoes";
  versao: number;
  detectar(cabecalhos: string[]): boolean;
  normalizar(
    linha: Record<string, unknown>,
  ): Resultado<RegistroCanonico[]>;
  // Relatorios reais podem ter linhas de titulo antes do cabecalho
  // (ex.: Mercado Livre). Retorna o indice da linha de cabecalho ou -1.
  localizarCabecalho?(linhas: readonly (readonly unknown[])[]): number;
  // Linhas descritivas logo apos o cabecalho (ex.: TikTok traz a
  // definicao de cada coluna na linha seguinte), puladas na leitura.
  linhasParaPularAposCabecalho?: number;
}

export type ResultadoLeituraArquivo =
  | {
      ok: true;
      plataforma: string;
      relatorio: Importador["relatorio"];
      versao: number;
      linhas: LinhaImportacao[];
    }
  | { ok: false; erro: string };
