import { buscarPerfilAtual } from "@/lib/auth/perfil";
import { criarClienteServidor } from "@/lib/supabase/server";

export type DevolucaoListada = {
  id: string;
  pedidoNumero: string;
  pedidoStatus: string;
  lojaNome: string;
  skuExterno: string;
  quantidade: number;
  dataAbertura: string;
  dataConclusao: string | null;
  motivo: string;
  condicao: string | null;
};

export type CancelamentoListado = {
  id: string;
  pedidoNumero: string;
  pedidoStatus: string;
  lojaNome: string;
  data: string;
  motivo: string;
  responsavelNome: string;
};

export type OpcaoPedido = {
  id: string;
  numero: string;
  status: string;
  itens: { id: string; skuExterno: string; quantidade: number }[];
};

export async function listarDevolucoes(): Promise<DevolucaoListada[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("devolucoes")
    .select(
      "id, quantidade, data_abertura, data_conclusao, motivo, condicao, pedidos(numero_externo, status, lojas(nome)), itens_pedido(sku_externo)",
    )
    .order("data_abertura", { ascending: false })
    .order("criado_em", { ascending: false });

  return (data ?? []).map((devolucao) => ({
    id: devolucao.id,
    pedidoNumero: devolucao.pedidos?.numero_externo ?? "",
    pedidoStatus: devolucao.pedidos?.status ?? "",
    lojaNome: devolucao.pedidos?.lojas?.nome ?? "",
    skuExterno: devolucao.itens_pedido?.sku_externo ?? "",
    quantidade: devolucao.quantidade,
    dataAbertura: devolucao.data_abertura,
    dataConclusao: devolucao.data_conclusao,
    motivo: devolucao.motivo,
    condicao: devolucao.condicao,
  }));
}

export async function listarCancelamentos(): Promise<CancelamentoListado[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("cancelamentos")
    .select(
      "id, data, motivo, responsavel, pedidos(numero_externo, status, lojas(nome))",
    )
    .order("data", { ascending: false });

  const linhas = data ?? [];
  const responsavelIds = linhas
    .map((cancelamento) => cancelamento.responsavel)
    .filter((id): id is string => id !== null);
  const nomePorId = new Map<string, string>();
  if (responsavelIds.length > 0) {
    const { data: perfis } = await supabase
      .from("perfis_usuario")
      .select("id, nome")
      .in("id", responsavelIds);
    for (const perfil of perfis ?? []) {
      nomePorId.set(perfil.id, perfil.nome);
    }
  }

  return linhas.map((cancelamento) => ({
    id: cancelamento.id,
    pedidoNumero: cancelamento.pedidos?.numero_externo ?? "",
    pedidoStatus: cancelamento.pedidos?.status ?? "",
    lojaNome: cancelamento.pedidos?.lojas?.nome ?? "",
    data: cancelamento.data,
    motivo: cancelamento.motivo,
    responsavelNome: cancelamento.responsavel
      ? (nomePorId.get(cancelamento.responsavel) ?? "")
      : "",
  }));
}

export async function listarOpcoesRegistro(): Promise<OpcaoPedido[]> {
  const perfil = await buscarPerfilAtual();
  const ehOperador = perfil?.papel === "operador";
  const supabase = await criarClienteServidor();

  const { data: pedidos } = await supabase
    .from("pedidos")
    .select("id, numero_externo, status")
    .order("data_venda", { ascending: false })
    .limit(100);

  const listaPedidos = pedidos ?? [];
  if (listaPedidos.length === 0) {
    return [];
  }
  const pedidoIds = listaPedidos.map((pedido) => pedido.id);

  const itensPorPedido = new Map<
    string,
    { id: string; skuExterno: string; quantidade: number }[]
  >();
  const registrarItem = (
    pedidoId: string,
    item: { id: string; sku_externo: string; quantidade: number },
  ) => {
    const lista = itensPorPedido.get(pedidoId) ?? [];
    lista.push({
      id: item.id,
      skuExterno: item.sku_externo,
      quantidade: item.quantidade,
    });
    itensPorPedido.set(pedidoId, lista);
  };

  if (ehOperador) {
    const { data: itens } = await supabase
      .from("v_itens_pedido_operador")
      .select("id, pedido_id, sku_externo, quantidade")
      .in("pedido_id", pedidoIds)
      .order("sku_externo");
    for (const item of itens ?? []) {
      registrarItem(item.pedido_id, item);
    }
  } else {
    const { data: itens } = await supabase
      .from("itens_pedido")
      .select("id, pedido_id, sku_externo, quantidade")
      .in("pedido_id", pedidoIds)
      .order("sku_externo");
    for (const item of itens ?? []) {
      registrarItem(item.pedido_id, item);
    }
  }

  return listaPedidos.map((pedido) => ({
    id: pedido.id,
    numero: pedido.numero_externo,
    status: pedido.status,
    itens: itensPorPedido.get(pedido.id) ?? [],
  }));
}
