-- T5.2: painel e comparacoes (docs/01-produto.md, docs/03-dados.md).
-- Agregacoes no banco sobre a mesma fonte da lista (v_pedido_margem +
-- itens/lancamentos para o operador). p_fim e exclusivo.

create function public.resumo_periodo(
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
  por_pedido as (
    select
      pp.id,
      pp.status,
      pp.loja_id,
      pp.data_venda,
      coalesce(m.faturamento_bruto, 0)::bigint as bruto_view,
      (
        select coalesce(sum(i.preco_unit * i.quantidade), 0)
        from public.itens_pedido i
        where i.pedido_id = pp.id
      )::bigint as bruto_itens,
      (
        select coalesce(sum(i.preco_unit * i.quantidade), 0)
        from public.v_itens_pedido_operador i
        where i.pedido_id = pp.id
      )::bigint as bruto_operador,
      coalesce((
        select -sum(l.valor)
        from public.lancamentos l
        where l.pedido_id = pp.id and l.tipo = 'reembolso'
      ), 0)::bigint as reembolsos,
      coalesce((
        select -sum(l.valor)
        from public.lancamentos l
        where l.pedido_id = pp.id and l.tipo = 'desconto_vendedor'
      ), 0)::bigint as descontos,
      m.margem,
      (
        select coalesce(sum(i.quantidade), 0)
        from public.itens_pedido i
        where i.pedido_id = pp.id
      )::bigint as unidades,
      exists (
        select 1
        from public.devolucoes d
        where d.pedido_id = pp.id and d.data_conclusao is not null
      ) as tem_devolucao
    from pedidos_periodo pp
    left join public.v_pedido_margem m on m.pedido_id = pp.id
  ),
  com_bruto as (
    select
      *,
      case
        when (select public.papel_atual()) = 'operador' then bruto_operador
        else bruto_view
      end as faturamento_bruto,
      case
        when status <> 'cancelado' then 0::bigint
        when (select public.papel_atual()) = 'operador' then bruto_operador
        else bruto_itens
      end as receita_cancelada
    from por_pedido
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
    from com_bruto
  ),
  por_plataforma as (
    select
      l.plataforma_id,
      pl.nome as plataforma_nome,
      coalesce(sum(cb.faturamento_bruto), 0)::bigint
        - coalesce(sum(cb.receita_cancelada), 0)::bigint
        - coalesce(sum(cb.reembolsos), 0)::bigint
        - coalesce(sum(cb.descontos), 0)::bigint as faturamento_liquido,
      case
        when (select public.papel_atual()) = 'operador' then null::bigint
        else coalesce(
          sum(cb.margem) filter (where cb.status <> 'cancelado'), 0
        )::bigint
      end as margem,
      count(*) filter (where cb.status <> 'cancelado')::bigint as pedidos,
      max(cb.data_venda)::date as dados_ate
    from com_bruto cb
    join public.lojas l on l.id = cb.loja_id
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

create function public.serie_periodo(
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
  valores as (
    select
      b.inicio_bucket,
      (
        select coalesce(sum(m.faturamento_bruto), 0)
          + coalesce((
              select sum(i.preco_unit * i.quantidade)
              from public.v_itens_pedido_operador i
              join public.pedidos p2 on p2.id = i.pedido_id
              where p2.data_venda >= b.inicio_bucket
                and p2.data_venda < b.fim_bucket
                and (p_lojas is null or p2.loja_id = any (p_lojas))
                and (select public.papel_atual()) = 'operador'
            ), 0)
          - coalesce((
              select sum(s_receita.preco_unit * s_receita.quantidade)
              from public.itens_pedido s_receita
              join public.pedidos p3 on p3.id = s_receita.pedido_id
              where p3.data_venda >= b.inicio_bucket
                and p3.data_venda < b.fim_bucket
                and p3.status = 'cancelado'
                and (p_lojas is null or p3.loja_id = any (p_lojas))
            ), 0)
          - coalesce((
              select sum(i.preco_unit * i.quantidade)
              from public.v_itens_pedido_operador i
              join public.pedidos p3 on p3.id = i.pedido_id
              where p3.data_venda >= b.inicio_bucket
                and p3.data_venda < b.fim_bucket
                and p3.status = 'cancelado'
                and (p_lojas is null or p3.loja_id = any (p_lojas))
                and (select public.papel_atual()) = 'operador'
            ), 0)
          - coalesce((
              select -sum(l.valor)
              from public.lancamentos l
              join public.pedidos p4 on p4.id = l.pedido_id
              where p4.data_venda >= b.inicio_bucket
                and p4.data_venda < b.fim_bucket
                and l.tipo in ('reembolso', 'desconto_vendedor')
                and (p_lojas is null or p4.loja_id = any (p_lojas))
            ), 0)
        from public.v_pedido_margem m
        join public.pedidos p on p.id = m.pedido_id
        where p.data_venda >= b.inicio_bucket
          and p.data_venda < b.fim_bucket
          and (p_lojas is null or p.loja_id = any (p_lojas))
      )::bigint as atual_liquido,
      (
        select coalesce(sum(m.margem), 0)
        from public.v_pedido_margem m
        join public.pedidos p on p.id = m.pedido_id
        where p.data_venda >= b.inicio_bucket
          and p.data_venda < b.fim_bucket
          and p.status <> 'cancelado'
          and (p_lojas is null or p.loja_id = any (p_lojas))
      )::bigint as atual_margem,
      (
        select coalesce(sum(m.faturamento_bruto), 0)
          + coalesce((
              select sum(i.preco_unit * i.quantidade)
              from public.v_itens_pedido_operador i
              join public.pedidos p2 on p2.id = i.pedido_id
              where p2.data_venda >= b.inicio_bucket - (p_fim - p_inicio)
                and p2.data_venda < b.fim_bucket - (p_fim - p_inicio)
                and (p_lojas is null or p2.loja_id = any (p_lojas))
                and (select public.papel_atual()) = 'operador'
            ), 0)
          - coalesce((
              select sum(s_receita.preco_unit * s_receita.quantidade)
              from public.itens_pedido s_receita
              join public.pedidos p3 on p3.id = s_receita.pedido_id
              where p3.data_venda >= b.inicio_bucket - (p_fim - p_inicio)
                and p3.data_venda < b.fim_bucket - (p_fim - p_inicio)
                and p3.status = 'cancelado'
                and (p_lojas is null or p3.loja_id = any (p_lojas))
            ), 0)
          - coalesce((
              select sum(i.preco_unit * i.quantidade)
              from public.v_itens_pedido_operador i
              join public.pedidos p3 on p3.id = i.pedido_id
              where p3.data_venda >= b.inicio_bucket - (p_fim - p_inicio)
                and p3.data_venda < b.fim_bucket - (p_fim - p_inicio)
                and p3.status = 'cancelado'
                and (p_lojas is null or p3.loja_id = any (p_lojas))
                and (select public.papel_atual()) = 'operador'
            ), 0)
          - coalesce((
              select -sum(l.valor)
              from public.lancamentos l
              join public.pedidos p4 on p4.id = l.pedido_id
              where p4.data_venda >= b.inicio_bucket - (p_fim - p_inicio)
                and p4.data_venda < b.fim_bucket - (p_fim - p_inicio)
                and l.tipo in ('reembolso', 'desconto_vendedor')
                and (p_lojas is null or p4.loja_id = any (p_lojas))
            ), 0)
        from public.v_pedido_margem m
        join public.pedidos p on p.id = m.pedido_id
        where p.data_venda >= b.inicio_bucket - (p_fim - p_inicio)
          and p.data_venda < b.fim_bucket - (p_fim - p_inicio)
          and (p_lojas is null or p.loja_id = any (p_lojas))
      )::bigint as anterior_liquido,
      (
        select coalesce(sum(m.margem), 0)
        from public.v_pedido_margem m
        join public.pedidos p on p.id = m.pedido_id
        where p.data_venda >= b.inicio_bucket - (p_fim - p_inicio)
          and p.data_venda < b.fim_bucket - (p_fim - p_inicio)
          and p.status <> 'cancelado'
          and (p_lojas is null or p.loja_id = any (p_lojas))
      )::bigint as anterior_margem
    from buckets b
  )
  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'rotulo', to_char(inicio_bucket at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'),
        'atual_liquido', atual_liquido,
        'atual_margem',
          case when (select public.papel_atual()) = 'operador' then null
               else atual_margem end,
        'anterior_liquido', anterior_liquido,
        'anterior_margem',
          case when (select public.papel_atual()) = 'operador' then null
               else anterior_margem end
      )
      order by inicio_bucket
    )
    from valores
  ), '[]'::jsonb);
$$;

revoke all on function public.resumo_periodo(timestamptz, timestamptz, uuid[]) from public;
revoke all on function public.serie_periodo(timestamptz, timestamptz, text, uuid[]) from public;
grant execute on function public.resumo_periodo(timestamptz, timestamptz, uuid[]) to authenticated;
grant execute on function public.serie_periodo(timestamptz, timestamptz, text, uuid[]) to authenticated;
