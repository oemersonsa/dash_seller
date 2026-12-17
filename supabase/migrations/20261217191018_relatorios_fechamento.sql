-- T7.1: relatorios mensais e fechamento (docs/01-produto.md).
-- Fechar guarda a foto (jsonb) dos numeros do escopo naquele instante;
-- o relatorio fechado exibe a foto e avisa se os numeros vivos mudaram.

create table public.fechamentos (
  id uuid primary key default gen_random_uuid(),
  mes date not null check (mes = date_trunc('month', mes)::date),
  plataforma_id uuid references public.plataformas (id),
  foto jsonb not null,
  fechado_por uuid references public.perfis_usuario (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create unique index fechamentos_escopo_unico
  on public.fechamentos (
    mes,
    (coalesce(plataforma_id, '00000000-0000-0000-0000-000000000000'::uuid))
  );

create trigger fechamentos_atualizar_atualizado_em
  before update on public.fechamentos
  for each row execute function public.atualizar_atualizado_em();

alter table public.fechamentos enable row level security;

-- A foto contem margem: operador nao le (mesma regra de custos/margem).
create policy fechamentos_ler
  on public.fechamentos for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'leitor'])));

-- Ranking de produtos do periodo. Por faturamento: receita mantida dos
-- itens. Por margem: margem direta do item (preco - custo - embalagem
-- das unidades mantidas), sem rateio de taxas/imposto do pedido.
create function public.ranking_produtos(
  p_inicio timestamptz,
  p_fim timestamptz,
  p_lojas uuid[] default null,
  p_limite integer default 10
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with devolvidas as (
    select item_id,
           sum(quantidade) filter (where data_conclusao is not null)::integer
             as devolvida_qtd
    from public.devolucoes
    group by item_id
  ),
  por_produto as (
    select
      pr.id as produto_id,
      pr.sku_interno,
      pr.nome,
      coalesce(sum(
        i.preco_unit * (i.quantidade - coalesce(d.devolvida_qtd, 0))
      ), 0)::bigint as faturamento,
      coalesce(sum(
        (i.preco_unit - coalesce(i.custo_unit, 0) - coalesce(i.embalagem_unit, 0))
        * (i.quantidade - coalesce(d.devolvida_qtd, 0))
      ), 0)::bigint as margem_direta,
      coalesce(sum(i.quantidade - coalesce(d.devolvida_qtd, 0)), 0)::bigint
        as unidades
    from public.itens_pedido i
    join public.pedidos p on p.id = i.pedido_id
    join public.produtos pr on pr.id = i.produto_id
    left join devolvidas d on d.item_id = i.id
    where p.data_venda >= p_inicio
      and p.data_venda < p_fim
      and p.status <> 'cancelado'
      and (p_lojas is null or p.loja_id = any (p_lojas))
    group by pr.id, pr.sku_interno, pr.nome
  )
  select jsonb_build_object(
    'por_faturamento', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.faturamento desc)
      from (
        select * from por_produto
        order by faturamento desc
        limit greatest(coalesce(p_limite, 10), 1)
      ) x
    ), '[]'::jsonb),
    'por_margem', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.margem_direta desc)
      from (
        select * from por_produto
        order by margem_direta desc
        limit greatest(coalesce(p_limite, 10), 1)
      ) x
    ), '[]'::jsonb)
  );
$$;

create function public.fechar_mes(
  p_mes date,
  p_plataforma_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inicio timestamptz;
  v_fim timestamptz;
  v_lojas uuid[];
  v_foto jsonb;
  v_meta record;
  v_id uuid;
begin
  if (select auth.uid()) is not null
    and not (select public.perfil_tem_papel(array['admin', 'gerente'])) then
    raise exception 'sem permissao para fechar mes' using errcode = '42501';
  end if;

  if p_mes <> date_trunc('month', p_mes)::date then
    raise exception 'mes de fechamento deve ser o primeiro dia do mes';
  end if;

  v_inicio := p_mes::timestamptz;
  v_fim := (p_mes + interval '1 month')::timestamptz;

  if p_plataforma_id is not null then
    select array_agg(id) into v_lojas
    from public.lojas
    where plataforma_id = p_plataforma_id;
  end if;

  select * into v_meta
  from public.metas
  where mes = p_mes
    and plataforma_id is not distinct from p_plataforma_id;

  v_foto := public.resumo_periodo(v_inicio, v_fim, v_lojas)
    || jsonb_build_object(
      'mes', p_mes,
      'plataforma_id', p_plataforma_id,
      'meta_faturamento', v_meta.faturamento,
      'meta_margem', v_meta.margem
    );

  begin
    insert into public.fechamentos (mes, plataforma_id, foto, fechado_por)
    values (p_mes, p_plataforma_id, v_foto, (select auth.uid()))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'mes ja fechado neste escopo; reabra para fechar de novo';
  end;

  return jsonb_build_object(
    'fechamento_id', v_id,
    'mes', p_mes,
    'plataforma_id', p_plataforma_id
  );
end;
$$;

create function public.reabrir_mes(
  p_mes date,
  p_plataforma_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is not null
    and not (select public.perfil_tem_papel(array['admin', 'gerente'])) then
    raise exception 'sem permissao para reabrir mes' using errcode = '42501';
  end if;

  delete from public.fechamentos
  where mes = p_mes
    and plataforma_id is not distinct from p_plataforma_id
  returning id into v_id;
  if v_id is null then
    raise exception 'mes nao esta fechado neste escopo';
  end if;

  return jsonb_build_object(
    'fechamento_id', v_id,
    'mes', p_mes,
    'plataforma_id', p_plataforma_id,
    'reaberto', true
  );
end;
$$;

revoke all on function public.ranking_produtos(timestamptz, timestamptz, uuid[], integer) from public;
revoke all on function public.fechar_mes(date, uuid) from public;
revoke all on function public.reabrir_mes(date, uuid) from public;
grant execute on function public.ranking_produtos(timestamptz, timestamptz, uuid[], integer) to authenticated;
grant execute on function public.fechar_mes(date, uuid) to authenticated;
grant execute on function public.reabrir_mes(date, uuid) to authenticated;
