-- T9.1: reescreve resumo/serie em forma agregada (um scan por tabela
-- do periodo, sem subqueries correlacionadas por pedido/bucket).
-- Medido com 100 mil pedidos: serie diaria do mes de ~17s para <1s.

create or replace function public.resumo_periodo(
  p_inicio timestamptz,
  p_fim timestamptz,
  p_lojas uuid[] default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with pedidos_periodo as (
    select p.id, p.status, p.data_venda, p.loja_id
    from public.pedidos p
    where p.data_venda >= p_inicio
      and p.data_venda < p_fim
      and (p_lojas is null or p.loja_id = any (p_lojas))
  ),
  itens_agg as (
    select
      i.pedido_id,
      coalesce(sum(i.preco_unit * i.quantidade), 0)::bigint as bruto_itens,
      coalesce(sum(i.quantidade), 0)::bigint as unidades
    from public.itens_pedido i
    join pedidos_periodo pp on pp.id = i.pedido_id
    group by i.pedido_id
  ),
  itens_operador_agg as (
    select
      i.pedido_id,
      coalesce(sum(i.preco_unit * i.quantidade), 0)::bigint as bruto_operador,
      coalesce(sum(i.quantidade), 0)::bigint as unidades
    from public.v_itens_pedido_operador i
    join pedidos_periodo pp on pp.id = i.pedido_id
    group by i.pedido_id
  ),
  lanc_agg as (
    select
      l.pedido_id,
      coalesce(
        -sum(l.valor) filter (where l.tipo = 'reembolso'), 0
      )::bigint as reembolsos,
      coalesce(
        -sum(l.valor) filter (where l.tipo = 'desconto_vendedor'), 0
      )::bigint as descontos
    from public.lancamentos l
    join pedidos_periodo pp on pp.id = l.pedido_id
    group by l.pedido_id
  ),
  por_pedido as (
    select
      pp.id,
      pp.status,
      pp.loja_id,
      pp.data_venda,
      case
        when (select public.papel_atual()) = 'operador'
          then coalesce(ioa.bruto_operador, 0)
        else coalesce(m.faturamento_bruto, 0)
      end::bigint as faturamento_bruto,
      case
        when pp.status <> 'cancelado' then 0::bigint
        when (select public.papel_atual()) = 'operador'
          then coalesce(ioa.bruto_operador, 0)
        else coalesce(ia.bruto_itens, 0)
      end as receita_cancelada,
      coalesce(la.reembolsos, 0) as reembolsos,
      coalesce(la.descontos, 0) as descontos,
      m.margem,
      case
        when (select public.papel_atual()) = 'operador'
          then coalesce(ioa.unidades, 0)
        else coalesce(ia.unidades, 0)
      end as unidades,
      exists (
        select 1
        from public.devolucoes d
        where d.pedido_id = pp.id and d.data_conclusao is not null
      ) as tem_devolucao
    from pedidos_periodo pp
    left join public.v_pedido_margem m on m.pedido_id = pp.id
    left join itens_agg ia on ia.pedido_id = pp.id
    left join itens_operador_agg ioa on ioa.pedido_id = pp.id
    left join lanc_agg la on la.pedido_id = pp.id
  ),
  totais as (
    select
      coalesce(sum(faturamento_bruto), 0)::bigint as faturamento_bruto,
      (
        coalesce(sum(faturamento_bruto), 0)
        - coalesce(sum(receita_cancelada), 0)
        - coalesce(sum(reembolsos), 0)
        - coalesce(sum(descontos), 0)
      )::bigint as faturamento_liquido,
      case
        when (select public.papel_atual()) = 'operador' then null::bigint
        else coalesce(sum(margem) filter (where status <> 'cancelado'), 0)::bigint
      end as margem,
      count(*) filter (where status <> 'cancelado')::bigint as pedidos_validos,
      coalesce(
        sum(unidades) filter (where status <> 'cancelado'), 0
      )::bigint as unidades,
      count(*) filter (where status = 'cancelado')::bigint as cancelamentos,
      count(*) filter (where tem_devolucao)::bigint as devolucoes,
      count(*) filter (
        where status <> 'cancelado' and margem < 0
      )::bigint as pedidos_prejuizo
    from por_pedido
  ),
  por_plataforma as (
    select
      l.plataforma_id,
      pl.nome as plataforma_nome,
      (
        coalesce(sum(pp.faturamento_bruto), 0)
        - coalesce(sum(pp.receita_cancelada), 0)
        - coalesce(sum(pp.reembolsos), 0)
        - coalesce(sum(pp.descontos), 0)
      )::bigint as faturamento_liquido,
      case
        when (select public.papel_atual()) = 'operador' then null::bigint
        else coalesce(
          sum(pp.margem) filter (where pp.status <> 'cancelado'), 0
        )::bigint
      end as margem,
      count(*) filter (where pp.status <> 'cancelado')::bigint as pedidos,
      max(pp.data_venda)::date as dados_ate
    from por_pedido pp
    join public.lojas l on l.id = pp.loja_id
    join public.plataformas pl on pl.id = l.plataforma_id
    group by l.plataforma_id, pl.nome
  )
  select jsonb_build_object(
    'faturamento_bruto', (select faturamento_bruto from totais),
    'faturamento_liquido', (select faturamento_liquido from totais),
    'margem', (select margem from totais),
    'margem_pct_bps', case
      when (select faturamento_bruto from totais) = 0
        or (select margem from totais) is null then null
      else round(
        (select margem from totais)::numeric * 10000
        / (select faturamento_bruto from totais)
      )::integer
    end,
    'pedidos', (select pedidos_validos from totais),
    'unidades', (select unidades from totais),
    'ticket_medio', case
      when (select pedidos_validos from totais) = 0 then null
      else round(
        (select faturamento_liquido from totais)::numeric
        / (select pedidos_validos from totais)
      )::bigint
    end,
    'cancelamentos', (select cancelamentos from totais),
    'devolucoes', (select devolucoes from totais),
    'pedidos_prejuizo', (select pedidos_prejuizo from totais),
    'por_plataforma', coalesce((
      select jsonb_agg(
        to_jsonb(pp) order by pp.faturamento_liquido desc
      )
      from por_plataforma pp
    ), '[]'::jsonb)
  );
$$;

create or replace function public.serie_periodo(
  p_inicio timestamptz,
  p_fim timestamptz,
  p_granularidade text,
  p_lojas uuid[] default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with buckets as (
    select
      gs as inicio_bucket,
      (
        gs + case p_granularidade
          when 'semana' then interval '7 days'
          when 'mes' then interval '1 month'
          else interval '1 day'
        end
      ) as fim_bucket
    from generate_series(
      p_inicio,
      p_fim - case p_granularidade
        when 'semana' then interval '7 days'
        when 'mes' then interval '1 month'
        else interval '1 day'
      end,
      case p_granularidade
        when 'semana' then interval '7 days'
        when 'mes' then interval '1 month'
        else interval '1 day'
      end
    ) gs
  ),
  pedidos_periodo as (
    select p.id, p.status, p.data_venda, p.loja_id
    from public.pedidos p
    where p.data_venda >= p_inicio - (p_fim - p_inicio)
      and p.data_venda < p_fim
      and (p_lojas is null or p.loja_id = any (p_lojas))
  ),
  itens_agg as (
    select
      i.pedido_id,
      coalesce(sum(i.preco_unit * i.quantidade), 0)::bigint as bruto_itens
    from public.itens_pedido i
    join pedidos_periodo pp on pp.id = i.pedido_id
    group by i.pedido_id
  ),
  itens_operador_agg as (
    select
      i.pedido_id,
      coalesce(sum(i.preco_unit * i.quantidade), 0)::bigint as bruto_operador
    from public.v_itens_pedido_operador i
    join pedidos_periodo pp on pp.id = i.pedido_id
    group by i.pedido_id
  ),
  lanc_agg as (
    select
      l.pedido_id,
      coalesce(
        -sum(l.valor) filter (where l.tipo in ('reembolso', 'desconto_vendedor')),
        0
      )::bigint as reembolsos_descontos
    from public.lancamentos l
    join pedidos_periodo pp on pp.id = l.pedido_id
    group by l.pedido_id
  ),
  por_pedido as (
    select
      pp.id,
      pp.status,
      pp.data_venda,
      (
        case
          when (select public.papel_atual()) = 'operador'
            then coalesce(ioa.bruto_operador, 0)
          else coalesce(m.faturamento_bruto, 0)
        end
        - case
            when pp.status <> 'cancelado' then 0::bigint
            when (select public.papel_atual()) = 'operador'
              then coalesce(ioa.bruto_operador, 0)
            else coalesce(ia.bruto_itens, 0)
          end
        - coalesce(la.reembolsos_descontos, 0)
      )::bigint as liquido,
      m.margem
    from pedidos_periodo pp
    left join public.v_pedido_margem m on m.pedido_id = pp.id
    left join itens_agg ia on ia.pedido_id = pp.id
    left join itens_operador_agg ioa on ioa.pedido_id = pp.id
    left join lanc_agg la on la.pedido_id = pp.id
  ),
  atual_agg as (
    select
      b.inicio_bucket,
      coalesce(sum(pp.liquido), 0)::bigint as liquido,
      coalesce(
        sum(pp.margem) filter (where pp.status <> 'cancelado'), 0
      )::bigint as margem
    from buckets b
    left join por_pedido pp
      on pp.data_venda >= b.inicio_bucket
      and pp.data_venda < b.fim_bucket
    group by b.inicio_bucket
  ),
  anterior_agg as (
    select
      b.inicio_bucket,
      coalesce(sum(pp.liquido), 0)::bigint as liquido,
      coalesce(
        sum(pp.margem) filter (where pp.status <> 'cancelado'), 0
      )::bigint as margem
    from buckets b
    left join por_pedido pp
      on pp.data_venda >= b.inicio_bucket - (p_fim - p_inicio)
      and pp.data_venda < b.fim_bucket - (p_fim - p_inicio)
    group by b.inicio_bucket
  )
  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'rotulo', to_char(b.inicio_bucket at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'),
        'atual_liquido', aa.liquido,
        'atual_margem',
          case when (select public.papel_atual()) = 'operador' then null
               else aa.margem end,
        'anterior_liquido', pa.liquido,
        'anterior_margem',
          case when (select public.papel_atual()) = 'operador' then null
               else pa.margem end
      )
      order by b.inicio_bucket
    )
    from buckets b
    join atual_agg aa on aa.inicio_bucket = b.inicio_bucket
    join anterior_agg pa on pa.inicio_bucket = b.inicio_bucket
  ), '[]'::jsonb);
$$;
