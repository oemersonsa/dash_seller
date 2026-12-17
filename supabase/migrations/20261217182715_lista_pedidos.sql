-- T3.4: busca paginada de pedidos. Linhas e totais saem da mesma
-- consulta sobre v_pedido_margem, entao o total da lista e a soma do
-- extrato de cada pedido por construcao.
-- p_fim e inclusivo (dia inteiro): linhas com data_venda ate o fim
-- daquele dia entram no filtro.

-- Correcao do filtro da v_pedido_margem: papel_atual() e nulo para
-- postgres/service_role (auth.uid() nulo), que devem enxergar a view;
-- usuario autenticado continua sujeito ao papel. A RLS das tabelas
-- base segue valendo por invoker para anon/authenticated.
create or replace view public.v_pedido_margem
with (security_invoker = true) as
with itens_agg as (
  select
    pedido_id,
    coalesce(sum(preco_unit * quantidade), 0)::bigint as faturamento_bruto,
    coalesce(
      sum(custo_unit * quantidade) filter (where custo_unit is not null), 0
    )::bigint as custo_total,
    coalesce(
      sum(embalagem_unit * quantidade) filter (where embalagem_unit is not null), 0
    )::bigint as embalagem_total,
    bool_or(custo_unit is null) as margem_provisoria
  from public.itens_pedido
  group by pedido_id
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
      else ((coalesce(i.faturamento_bruto, 0) * p.imposto_bps + 5000) / 10000)::bigint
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

create function public.buscar_pedidos(
  p_loja_id uuid default null,
  p_plataforma_id uuid default null,
  p_status text default null,
  p_inicio timestamptz default null,
  p_fim timestamptz default null,
  p_busca text default null,
  p_pagina integer default 1,
  p_por_pagina integer default 20
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select
      p.id,
      p.numero_externo,
      p.data_venda,
      p.status,
      p.loja_id,
      l.nome as loja_nome,
      l.plataforma_id,
      pl.nome as plataforma_nome,
      coalesce(
        m.faturamento_bruto,
        (
          select coalesce(sum(i.preco_unit * i.quantidade), 0)
          from public.v_itens_pedido_operador i
          where i.pedido_id = p.id
        )
      )::bigint as faturamento_bruto,
      m.margem,
      m.margem_pct_bps,
      m.margem_provisoria
    from public.pedidos p
    join public.lojas l on l.id = p.loja_id
    join public.plataformas pl on pl.id = l.plataforma_id
    left join public.v_pedido_margem m on m.pedido_id = p.id
    where (p_loja_id is null or p.loja_id = p_loja_id)
      and (p_plataforma_id is null or l.plataforma_id = p_plataforma_id)
      and (p_status is null or p.status = p_status)
      and (p_inicio is null or p.data_venda >= p_inicio)
      and (p_fim is null or p.data_venda < p_fim + interval '1 day')
      and (
        p_busca is null or btrim(p_busca) = ''
        or p.numero_externo ilike '%' || p_busca || '%'
      )
  ),
  totais as (
    select
      count(*)::bigint as total,
      coalesce(sum(faturamento_bruto), 0)::bigint as faturamento_total,
      case
        when (select public.papel_atual()) = 'operador' then null::bigint
        else coalesce(sum(margem), 0)::bigint
      end as margem_total
    from base
  ),
  pagina as (
    select *
    from base
    order by data_venda desc, numero_externo desc
    offset greatest(coalesce(p_pagina, 1) - 1, 0) * greatest(coalesce(p_por_pagina, 20), 1)
    limit greatest(coalesce(p_por_pagina, 20), 1)
  )
  select jsonb_build_object(
    'total', (select total from totais),
    'faturamento_total', (select faturamento_total from totais),
    'margem_total', (select margem_total from totais),
    'pedidos', coalesce((
      select jsonb_agg(
        to_jsonb(pagina)
        order by pagina.data_venda desc, pagina.numero_externo desc
      )
      from pagina
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.buscar_pedidos(uuid, uuid, text, timestamptz, timestamptz, text, integer, integer) from public;
grant execute on function public.buscar_pedidos(uuid, uuid, text, timestamptz, timestamptz, text, integer, integer) to authenticated;
