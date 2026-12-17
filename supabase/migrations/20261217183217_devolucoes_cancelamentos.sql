-- T4.1: devolucoes e cancelamentos (docs/01-produto.md e docs/03-dados.md).
-- Status do pedido e recalculado pelas devolucoes; a margem passa a
-- tratar o retorno concluido: imposto so sobre a receita mantida
-- (estorno proporcional; cancelado zera) e custo do produto zerado
-- apenas nas unidades devolvidas revendaveis (perda mantem o custo).
-- Valores financeiros (reembolso, estornos, frete de retorno) entram
-- como lancamentos pelo importador, nao aqui.

create table public.devolucoes (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  item_id uuid not null references public.itens_pedido (id) on delete cascade,
  quantidade integer not null check (quantidade > 0),
  data_abertura date not null,
  data_conclusao date,
  motivo text not null check (btrim(motivo) <> ''),
  condicao text check (condicao is null or condicao in ('revendavel', 'perda')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (
    data_conclusao is null
    or (condicao is not null and data_conclusao >= data_abertura)
  )
);
create index devolucoes_pedido_idx on public.devolucoes (pedido_id);
create index devolucoes_item_idx on public.devolucoes (item_id);

create table public.cancelamentos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null unique references public.pedidos (id) on delete cascade,
  data date not null,
  motivo text not null check (btrim(motivo) <> ''),
  responsavel uuid references public.perfis_usuario (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger devolucoes_atualizar_atualizado_em
  before update on public.devolucoes
  for each row execute function public.atualizar_atualizado_em();
create trigger cancelamentos_atualizar_atualizado_em
  before update on public.cancelamentos
  for each row execute function public.atualizar_atualizado_em();

alter table public.devolucoes enable row level security;
alter table public.cancelamentos enable row level security;

create policy devolucoes_ler
  on public.devolucoes for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));
create policy cancelamentos_ler
  on public.cancelamentos for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));

-- Margem com devolucao concluida: receita mantida = preco das unidades
-- nao devolvidas; custo so das unidades nao revendaveis devolvidas
-- (revendavel zera, perda mantem); embalagem conta todas as unidades.
create or replace view public.v_pedido_margem
with (security_invoker = true) as
with devolvidas_agg as (
  select
    item_id,
    sum(quantidade)::integer as devolvida_qtd,
    sum(quantidade) filter (where condicao = 'revendavel')::integer
      as revendavel_qtd
  from public.devolucoes
  where data_conclusao is not null
  group by item_id
),
itens_agg as (
  select
    i.pedido_id,
    coalesce(sum(i.preco_unit * i.quantidade), 0)::bigint as faturamento_bruto,
    coalesce(
      sum(i.preco_unit * (i.quantidade - coalesce(d.devolvida_qtd, 0))), 0
    )::bigint as receita_mantida,
    coalesce(
      sum(
        coalesce(i.custo_unit, 0)
        * (i.quantidade - coalesce(d.revendavel_qtd, 0))
      ), 0
    )::bigint as custo_total,
    coalesce(
      sum(coalesce(i.embalagem_unit, 0) * i.quantidade), 0
    )::bigint as embalagem_total,
    bool_or(
      i.custo_unit is null
      and (i.quantidade - coalesce(d.devolvida_qtd, 0)) > 0
    ) as margem_provisoria
  from public.itens_pedido i
  left join devolvidas_agg d on d.item_id = i.id
  group by i.pedido_id
),
lanc_agg as (
  select
    pedido_id,
    coalesce(sum(valor), 0)::bigint as soma_lancamentos
  from public.lancamentos
  group by pedido_id
),
base as (
  select
    p.id as pedido_id,
    p.loja_id,
    p.numero_externo,
    p.data_venda,
    p.status,
    p.imposto_bps,
    coalesce(i.faturamento_bruto, 0) as faturamento_bruto,
    coalesce(l.soma_lancamentos, 0) as soma_lancamentos,
    coalesce(i.custo_total, 0) as custo_total,
    coalesce(i.embalagem_total, 0) as embalagem_total,
    coalesce(i.margem_provisoria, false) as margem_provisoria,
    case
      when p.status in ('cancelado', 'devolvido') then 0::bigint
      else ((coalesce(i.receita_mantida, 0) * p.imposto_bps + 5000) / 10000)::bigint
    end as imposto_valor
  from public.pedidos p
  left join itens_agg i on i.pedido_id = p.id
  left join lanc_agg l on l.pedido_id = p.id
  where (select auth.uid()) is null
    or (select public.papel_atual()) in ('admin', 'gerente', 'leitor')
),
resultado as (
  select
    *,
    soma_lancamentos - custo_total - embalagem_total - imposto_valor as margem
  from base
)
select
  pedido_id,
  loja_id,
  numero_externo,
  data_venda,
  status,
  imposto_bps,
  faturamento_bruto,
  soma_lancamentos,
  custo_total,
  embalagem_total,
  imposto_valor,
  margem,
  case
    when faturamento_bruto = 0 then null
    else round(margem::numeric * 10000 / faturamento_bruto)::integer
  end as margem_pct_bps,
  margem_provisoria
from resultado;

create function public.recalcular_status_devolucao(p_pedido_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_atual text;
  v_novo text;
  v_total integer;
  v_concluidas integer;
  v_abertas boolean;
begin
  select status into v_atual from public.pedidos where id = p_pedido_id;
  if not found or v_atual = 'cancelado' then
    return;
  end if;

  select coalesce(sum(quantidade), 0)::integer
  into v_total
  from public.itens_pedido
  where pedido_id = p_pedido_id;

  select coalesce(bool_or(data_conclusao is null), false)
  into v_abertas
  from public.devolucoes
  where pedido_id = p_pedido_id;

  select coalesce(sum(quantidade), 0)::integer
  into v_concluidas
  from public.devolucoes
  where pedido_id = p_pedido_id
    and data_conclusao is not null;

  v_novo := case
    when v_abertas then 'devolucao_aberta'
    when v_total > 0 and v_concluidas >= v_total then 'devolvido'
    when v_concluidas > 0 then 'devolvido_parcial'
    else v_atual
  end;

  if v_novo <> v_atual then
    update public.pedidos set status = v_novo where id = p_pedido_id;
  end if;
end;
$$;

create function public.registrar_devolucao(
  p_pedido_id uuid,
  p_item_id uuid,
  p_quantidade integer,
  p_data_abertura date,
  p_motivo text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
  v_devolvida integer;
  v_id uuid;
begin
  if (select auth.uid()) is not null
    and not (select public.perfil_tem_papel(array['admin', 'gerente', 'operador'])) then
    raise exception 'sem permissao para registrar devolucao' using errcode = '42501';
  end if;

  select i.quantidade, p.status as pedido_status
  into v_item
  from public.itens_pedido i
  join public.pedidos p on p.id = i.pedido_id
  where i.id = p_item_id and i.pedido_id = p_pedido_id;
  if not found then
    raise exception 'item nao encontrado para o pedido';
  end if;
  if v_item.pedido_status = 'cancelado' then
    raise exception 'pedido cancelado nao aceita devolucao';
  end if;
  if p_quantidade < 1 then
    raise exception 'quantidade deve ser pelo menos 1';
  end if;

  select coalesce(sum(quantidade), 0)::integer into v_devolvida
  from public.devolucoes
  where item_id = p_item_id;
  if p_quantidade > v_item.quantidade - v_devolvida then
    raise exception 'quantidade maior que o restante do item';
  end if;

  insert into public.devolucoes (
    pedido_id, item_id, quantidade, data_abertura, motivo
  ) values (
    p_pedido_id, p_item_id, p_quantidade, p_data_abertura, p_motivo
  ) returning id into v_id;

  perform public.recalcular_status_devolucao(p_pedido_id);

  return jsonb_build_object(
    'devolucao_id', v_id,
    'status', (select status from public.pedidos where id = p_pedido_id)
  );
end;
$$;

create function public.concluir_devolucao(
  p_devolucao_id uuid,
  p_data_conclusao date,
  p_condicao text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dev record;
begin
  if (select auth.uid()) is not null
    and not (select public.perfil_tem_papel(array['admin', 'gerente', 'operador'])) then
    raise exception 'sem permissao para concluir devolucao' using errcode = '42501';
  end if;

  select * into v_dev
  from public.devolucoes
  where id = p_devolucao_id
  for update;
  if not found then
    raise exception 'devolucao nao encontrada';
  end if;
  if v_dev.data_conclusao is not null then
    raise exception 'devolucao ja concluida';
  end if;
  if p_condicao not in ('revendavel', 'perda') then
    raise exception 'condicao invalida: use revendavel ou perda';
  end if;
  if p_data_conclusao < v_dev.data_abertura then
    raise exception 'data de conclusao anterior a abertura';
  end if;

  update public.devolucoes
  set data_conclusao = p_data_conclusao,
      condicao = p_condicao
  where id = p_devolucao_id;

  perform public.recalcular_status_devolucao(v_dev.pedido_id);

  return jsonb_build_object(
    'devolucao_id', v_dev.id,
    'status', (select status from public.pedidos where id = v_dev.pedido_id)
  );
end;
$$;

create function public.registrar_cancelamento(
  p_pedido_id uuid,
  p_data date,
  p_motivo text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_id uuid;
begin
  if (select auth.uid()) is not null
    and not (select public.perfil_tem_papel(array['admin', 'gerente', 'operador'])) then
    raise exception 'sem permissao para cancelar pedido' using errcode = '42501';
  end if;

  select status into v_status
  from public.pedidos
  where id = p_pedido_id
  for update;
  if not found then
    raise exception 'pedido nao encontrado';
  end if;
  if v_status = 'cancelado' then
    raise exception 'pedido ja cancelado';
  end if;

  insert into public.cancelamentos (pedido_id, data, motivo, responsavel)
  values (p_pedido_id, p_data, p_motivo, (select auth.uid()))
  returning id into v_id;

  update public.pedidos set status = 'cancelado' where id = p_pedido_id;

  return jsonb_build_object('cancelamento_id', v_id, 'status', 'cancelado');
end;
$$;

revoke all on function public.recalcular_status_devolucao(uuid) from public;
revoke all on function public.registrar_devolucao(uuid, uuid, integer, date, text) from public;
revoke all on function public.concluir_devolucao(uuid, date, text) from public;
revoke all on function public.registrar_cancelamento(uuid, date, text) from public;
grant execute on function public.registrar_devolucao(uuid, uuid, integer, date, text) to authenticated;
grant execute on function public.concluir_devolucao(uuid, date, text) to authenticated;
grant execute on function public.registrar_cancelamento(uuid, date, text) to authenticated;
