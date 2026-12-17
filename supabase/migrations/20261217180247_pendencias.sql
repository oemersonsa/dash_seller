-- T3.3: pendencias (SKU sem vinculo, sem custo, conflito de status).
-- Geradas na confirmacao da importacao; wizard/lista leem daqui e a
-- resolucao (resolver_pendencia) atualiza o item/pedido — a margem da
-- v_pedido_margem reflete na hora, porque e calculada sobre os itens.

create table public.pendencias (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (
    tipo in ('sku_sem_vinculo', 'sem_custo', 'conflito_status')
  ),
  pedido_id uuid references public.pedidos (id) on delete cascade,
  item_id uuid references public.itens_pedido (id) on delete cascade,
  importacao_linha_id uuid
    references public.importacao_linhas (id) on delete set null,
  detalhe text not null check (btrim(detalhe) <> ''),
  resolvida_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- No maximo uma pendencia aberta por (pedido, tipo, item).
create unique index pendencias_aberta_unica
  on public.pendencias (
    pedido_id, tipo,
    (coalesce(item_id, '00000000-0000-0000-0000-000000000000'::uuid))
  )
  where resolvida_em is null;
create index pendencias_abertas_idx
  on public.pendencias (tipo, criado_em)
  where resolvida_em is null;

create trigger pendencias_atualizar_atualizado_em
  before update on public.pendencias
  for each row execute function public.atualizar_atualizado_em();

alter table public.pendencias enable row level security;

create policy pendencias_ler
  on public.pendencias for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));

-- Confirmar passa a gerar/reavaliar pendencias por item aplicado e a
-- registrar o conflito das linhas que a previa marcou como regressao.
create or replace function public.confirmar_importacao(p_importacao_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_import record;
  v_linha record;
  v_item jsonb;
  v_lanc jsonb;
  v_dados jsonb;
  v_pedido_id uuid;
  v_data timestamptz;
  v_status_atual text;
  v_aplicados integer := 0;
  v_produto uuid;
  v_custo bigint;
  v_embalagem bigint;
  v_item_id uuid;
begin
  if (select auth.uid()) is not null
    and not (select public.perfil_tem_papel(array['admin', 'gerente', 'operador'])) then
    raise exception 'sem permissao para importar' using errcode = '42501';
  end if;

  select * into v_import
  from public.importacoes
  where id = p_importacao_id
  for update;
  if not found then
    raise exception 'importacao nao encontrada';
  end if;
  if v_import.status <> 'previsualizada' then
    raise exception 'importacao nao esta em previsualizacao';
  end if;
  if (select auth.uid()) is not null
    and v_import.usuario_id is distinct from (select auth.uid())
    and not (select public.eh_administrador()) then
    raise exception 'sem permissao para esta importacao' using errcode = '42501';
  end if;

  for v_linha in
    select * from public.importacao_linhas
    where importacao_id = p_importacao_id
      and resultado in ('novo', 'atualizado')
    order by numero
  loop
    v_dados := v_linha.dados_canonicos;
    v_data := (v_dados -> 'pedido' ->> 'data_venda')::timestamptz;
    v_pedido_id := v_linha.pedido_id;

    if v_pedido_id is null then
      select id into v_pedido_id
      from public.pedidos
      where loja_id = v_import.loja_id
        and numero_externo = (v_dados -> 'pedido' ->> 'numero_externo');
    end if;

    if v_pedido_id is null then
      insert into public.pedidos (
        loja_id, numero_externo, data_venda, status, imposto_bps, qualidade
      ) values (
        v_import.loja_id,
        v_dados -> 'pedido' ->> 'numero_externo',
        v_data,
        v_dados -> 'pedido' ->> 'status',
        (v_dados -> 'pedido' ->> 'imposto_bps')::integer,
        v_dados -> 'pedido' ->> 'qualidade'
      ) returning id into v_pedido_id;
    else
      select status into v_status_atual
      from public.pedidos where id = v_pedido_id;
      if public.rank_status(v_dados -> 'pedido' ->> 'status')
          < public.rank_status(v_status_atual) then
        continue;
      end if;
      update public.pedidos
      set data_venda = v_data,
          status = v_dados -> 'pedido' ->> 'status',
          imposto_bps = (v_dados -> 'pedido' ->> 'imposto_bps')::integer,
          qualidade = v_dados -> 'pedido' ->> 'qualidade'
      where id = v_pedido_id;
    end if;

    delete from public.itens_pedido ip
    where ip.pedido_id = v_pedido_id
      and not exists (
        select 1
        from jsonb_array_elements(coalesce(v_dados -> 'itens', '[]'::jsonb)) i
        where i ->> 'chave_item' = ip.chave_item
      );

    for v_item in
      select elem from jsonb_array_elements(
        coalesce(v_dados -> 'itens', '[]'::jsonb)) elem
    loop
      v_produto := (v_item ->> 'produto_id')::uuid;
      v_custo := coalesce(
        (v_item ->> 'custo_unit')::bigint,
        (select c.custo from public.custo_vigente_em(v_produto, v_data::date) c)
      );
      v_embalagem := coalesce(
        (v_item ->> 'embalagem_unit')::bigint,
        (select c.embalagem from public.custo_vigente_em(v_produto, v_data::date) c)
      );
      insert into public.itens_pedido (
        pedido_id, chave_item, produto_id, sku_externo, quantidade,
        preco_unit, custo_unit, embalagem_unit
      ) values (
        v_pedido_id,
        v_item ->> 'chave_item',
        v_produto,
        v_item ->> 'sku_externo',
        (v_item ->> 'quantidade')::integer,
        (v_item ->> 'preco_unit')::bigint,
        v_custo,
        v_embalagem
      )
      on conflict (pedido_id, chave_item) do update set
        produto_id = excluded.produto_id,
        sku_externo = excluded.sku_externo,
        quantidade = excluded.quantidade,
        preco_unit = excluded.preco_unit,
        custo_unit = excluded.custo_unit,
        embalagem_unit = excluded.embalagem_unit
      returning id into v_item_id;

      if v_produto is null then
        insert into public.pendencias (
          tipo, pedido_id, item_id, importacao_linha_id, detalhe
        ) values (
          'sku_sem_vinculo', v_pedido_id, v_item_id, v_linha.id,
          'SKU externo ' || (v_item ->> 'sku_externo')
            || ' sem vinculo com produto nesta loja.'
        )
        on conflict (
          pedido_id, tipo,
          (coalesce(item_id, '00000000-0000-0000-0000-000000000000'::uuid))
        ) where resolvida_em is null do nothing;
      else
        update public.pendencias
        set resolvida_em = now()
        where item_id = v_item_id
          and tipo = 'sku_sem_vinculo'
          and resolvida_em is null;

        if v_custo is null then
          insert into public.pendencias (
            tipo, pedido_id, item_id, importacao_linha_id, detalhe
          ) values (
            'sem_custo', v_pedido_id, v_item_id, v_linha.id,
            'Produto ' || (v_item ->> 'sku_externo')
              || ' sem custo vigente na data da venda.'
          )
          on conflict (
            pedido_id, tipo,
            (coalesce(item_id, '00000000-0000-0000-0000-000000000000'::uuid))
          ) where resolvida_em is null do nothing;
        else
          update public.pendencias
          set resolvida_em = now()
          where item_id = v_item_id
            and tipo = 'sem_custo'
            and resolvida_em is null;
        end if;
      end if;
    end loop;

    if jsonb_array_length(coalesce(v_dados -> 'lancamentos', '[]'::jsonb)) > 0 then
      delete from public.lancamentos l
      where l.pedido_id = v_pedido_id
        and l.origem in (
          select distinct x ->> 'origem'
          from jsonb_array_elements(v_dados -> 'lancamentos') x
        );

      for v_lanc in
        select elem from jsonb_array_elements(v_dados -> 'lancamentos') elem
      loop
        insert into public.lancamentos (
          pedido_id, tipo, valor, data, origem, chave_origem, importacao_id
        ) values (
          v_pedido_id,
          v_lanc ->> 'tipo',
          (v_lanc ->> 'valor')::bigint,
          (v_lanc ->> 'data')::date,
          v_lanc ->> 'origem',
          v_lanc ->> 'chave_origem',
          p_importacao_id
        )
        on conflict (pedido_id, tipo, origem, chave_origem) do update set
          valor = excluded.valor,
          data = excluded.data,
          importacao_id = excluded.importacao_id;
      end loop;
    end if;

    update public.importacao_linhas
    set pedido_id = v_pedido_id
    where id = v_linha.id;

    v_aplicados := v_aplicados + 1;
  end loop;

  -- Regressoes marcadas na previa viram pendencia de conflito.
  for v_linha in
    select * from public.importacao_linhas
    where importacao_id = p_importacao_id
      and resultado = 'erro'
      and erro like '%regride%'
    order by numero
  loop
    if v_linha.pedido_id is not null then
      insert into public.pendencias (
        tipo, pedido_id, item_id, importacao_linha_id, detalhe
      ) values (
        'conflito_status', v_linha.pedido_id, null, v_linha.id,
        'Conflito de status na importacao: ' || v_linha.erro || '.'
      )
      on conflict (
        pedido_id, tipo,
        (coalesce(item_id, '00000000-0000-0000-0000-000000000000'::uuid))
      ) where resolvida_em is null do nothing;
    end if;
  end loop;

  update public.importacoes
  set status = 'confirmada',
      aplicado_em = now(),
      contagens = contagens || jsonb_build_object('aplicados', v_aplicados)
  where id = p_importacao_id;

  return jsonb_build_object(
    'importacao_id', p_importacao_id,
    'aplicados', v_aplicados,
    'contagens', v_import.contagens || jsonb_build_object('aplicados', v_aplicados)
  );
end;
$$;

create function public.resolver_pendencia(
  p_pendencia_id uuid,
  p_decisao text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pend record;
  v_item record;
  v_produto uuid;
  v_custo record;
  v_encontrou_custo boolean;
  v_status_importado text;
begin
  if (select auth.uid()) is not null
    and not (select public.perfil_tem_papel(array['admin', 'gerente', 'operador'])) then
    raise exception 'sem permissao para resolver pendencias' using errcode = '42501';
  end if;

  select * into v_pend
  from public.pendencias
  where id = p_pendencia_id
  for update;
  if not found then
    raise exception 'pendencia nao encontrada';
  end if;
  if v_pend.resolvida_em is not null then
    raise exception 'pendencia ja resolvida';
  end if;

  if v_pend.tipo = 'sku_sem_vinculo' then
    select i.*, p.loja_id, p.data_venda
    into v_item
    from public.itens_pedido i
    join public.pedidos p on p.id = i.pedido_id
    where i.id = v_pend.item_id;
    if not found then
      raise exception 'item da pendencia nao encontrado';
    end if;

    select produto_id into v_produto
    from public.skus_plataforma
    where loja_id = v_item.loja_id
      and sku_externo = v_item.sku_externo;
    if v_produto is null then
      raise exception 'SKU % ainda nao vinculado em Produtos', v_item.sku_externo;
    end if;

    select * into v_custo
    from public.custo_vigente_em(v_produto, v_item.data_venda::date);
    v_encontrou_custo := found;

    update public.itens_pedido
    set produto_id = v_produto,
        custo_unit = coalesce(
          case when v_encontrou_custo then v_custo.custo end, custo_unit),
        embalagem_unit = coalesce(
          case when v_encontrou_custo then v_custo.embalagem end, embalagem_unit)
    where id = v_item.id;

    if v_encontrou_custo then
      update public.pendencias
      set resolvida_em = now()
      where item_id = v_item.id
        and tipo = 'sem_custo'
        and resolvida_em is null;
    else
      insert into public.pendencias (
        tipo, pedido_id, item_id, importacao_linha_id, detalhe
      ) values (
        'sem_custo', v_pend.pedido_id, v_item.id, v_pend.importacao_linha_id,
        'Produto ' || v_item.sku_externo
          || ' sem custo vigente na data da venda.'
      )
      on conflict (
        pedido_id, tipo,
        (coalesce(item_id, '00000000-0000-0000-0000-000000000000'::uuid))
      ) where resolvida_em is null do nothing;
    end if;

  elsif v_pend.tipo = 'sem_custo' then
    select i.*, p.data_venda
    into v_item
    from public.itens_pedido i
    join public.pedidos p on p.id = i.pedido_id
    where i.id = v_pend.item_id;
    if not found then
      raise exception 'item da pendencia nao encontrado';
    end if;
    if v_item.produto_id is null then
      raise exception 'item ainda sem produto vinculado';
    end if;

    select * into v_custo
    from public.custo_vigente_em(v_item.produto_id, v_item.data_venda::date);
    if not found then
      raise exception 'ainda nao ha custo vigente para a data da venda deste item';
    end if;

    update public.itens_pedido
    set custo_unit = v_custo.custo,
        embalagem_unit = v_custo.embalagem
    where id = v_item.id;

  elsif v_pend.tipo = 'conflito_status' then
    if p_decisao = 'aceitar_importado' then
      select dados_canonicos -> 'pedido' ->> 'status'
      into v_status_importado
      from public.importacao_linhas
      where id = v_pend.importacao_linha_id;
      if v_status_importado is null then
        raise exception 'linha de origem do conflito nao encontrada';
      end if;
      update public.pedidos
      set status = v_status_importado
      where id = v_pend.pedido_id;
    elsif p_decisao is null or p_decisao = 'manter_atual' then
      null;
    else
      raise exception 'decisao invalida para conflito de status';
    end if;
  else
    raise exception 'tipo de pendencia desconhecido';
  end if;

  update public.pendencias
  set resolvida_em = now()
  where id = v_pend.id;

  return jsonb_build_object(
    'pendencia_id', v_pend.id,
    'tipo', v_pend.tipo,
    'resolvida', true
  );
end;
$$;

revoke all on function public.resolver_pendencia(uuid, text) from public;
grant execute on function public.resolver_pendencia(uuid, text) to authenticated;
