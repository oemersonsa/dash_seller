-- T3.2: motor de importacao (docs/02-arquitetura.md): area temporaria
-- com previa (novo/atualizado/igual/erro), aplicacao em transacao unica
-- via funcoes definer e desfazer pelo snapshot anterior de cada linha.
-- Escrita direta pelas APIs continua bloqueada (sem policy de escrita);
-- quem pode importar e admin/gerente/operador (docs/01-produto.md).

create table public.importacoes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id),
  relatorio text not null check (relatorio in ('vendas', 'financeiro', 'devolucoes')),
  arquivo_hash text not null check (arquivo_hash ~ '^[a-f0-9]{64}$'),
  nome_arquivo text not null default '',
  status text not null default 'previsualizada' check (
    status in ('previsualizada', 'confirmada', 'desfeita')
  ),
  contagens jsonb not null default '{}'::jsonb,
  usuario_id uuid references auth.users (id),
  aplicado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index importacoes_loja_criado_idx
  on public.importacoes (loja_id, criado_em desc);

create table public.importacao_linhas (
  id uuid primary key default gen_random_uuid(),
  importacao_id uuid not null
    references public.importacoes (id) on delete cascade,
  numero integer not null check (numero >= 2),
  pedido_id uuid,
  dados_canonicos jsonb not null,
  resultado text not null check (resultado in ('novo', 'atualizado', 'igual', 'erro')),
  erro text,
  anterior jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (importacao_id, numero)
);

alter table public.lancamentos
  add constraint lancamentos_importacao_fk
  foreign key (importacao_id) references public.importacoes (id);
create index lancamentos_importacao_id_idx
  on public.lancamentos (importacao_id);

create trigger importacoes_atualizar_atualizado_em
  before update on public.importacoes
  for each row execute function public.atualizar_atualizado_em();
create trigger importacao_linhas_atualizar_atualizado_em
  before update on public.importacao_linhas
  for each row execute function public.atualizar_atualizado_em();

alter table public.importacoes enable row level security;
alter table public.importacao_linhas enable row level security;

create policy importacoes_ler
  on public.importacoes for select to authenticated
  using (
    (select public.perfil_tem_papel(array['admin', 'gerente', 'operador']))
    and (usuario_id = (select auth.uid()) or (select public.eh_administrador()))
  );

create policy importacao_linhas_ler
  on public.importacao_linhas for select to authenticated
  using (
    exists (
      select 1
      from public.importacoes i
      where i.id = importacao_id
        and (i.usuario_id = (select auth.uid()) or (select public.eh_administrador()))
    )
  );

-- Ordem dos status para a regra "importacao nunca faz regredir"
-- (docs/01-produto.md). Cancelado/devolvido sao terminais (5).
create function public.rank_status(p_status text)
returns integer
language sql
immutable
as $$
  select case p_status
    when 'pendente' then 0
    when 'pago' then 1
    when 'enviado' then 2
    when 'entregue' then 3
    when 'devolucao_aberta' then 4
    when 'devolvido_parcial' then 4
    when 'devolvido' then 5
    when 'cancelado' then 5
    else -1
  end;
$$;

create function public.criar_previsualizacao(
  p_loja_id uuid,
  p_relatorio text,
  p_arquivo_hash text,
  p_arquivo_nome text,
  p_linhas jsonb,
  p_importacao_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_importacao uuid;
  v_import record;
  v_linha jsonb;
  v_numero integer;
  v_dados jsonb;
  v_numero_externo text;
  v_pedido_id uuid;
  v_atual record;
  v_data timestamptz;
  v_status_proposto text;
  v_imposto integer;
  v_resultado text;
  v_erro text;
  v_anterior jsonb;
  v_igual_pedido boolean;
  v_igual_itens boolean;
  v_igual_lanc boolean;
  v_contagens jsonb;
begin
  if (select auth.uid()) is not null
    and not (select public.perfil_tem_papel(array['admin', 'gerente', 'operador'])) then
    raise exception 'sem permissao para importar' using errcode = '42501';
  end if;

  if p_importacao_id is null then
    insert into public.importacoes (
      loja_id, relatorio, arquivo_hash, nome_arquivo, usuario_id
    ) values (
      p_loja_id, p_relatorio, p_arquivo_hash, coalesce(p_arquivo_nome, ''),
      (select auth.uid())
    ) returning id into v_importacao;
  else
    v_importacao := p_importacao_id;
    select * into v_import
    from public.importacoes
    where id = v_importacao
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
  end if;

  for v_linha, v_numero in
    select elem, (elem ->> 'numero')::integer
    from jsonb_array_elements(coalesce(p_linhas, '[]'::jsonb)) elem
  loop
    begin
      if v_linha ? 'erro' then
        insert into public.importacao_linhas (
          importacao_id, numero, dados_canonicos, resultado, erro
        ) values (
          v_importacao, v_numero, v_linha, 'erro', v_linha ->> 'erro'
        ) on conflict (importacao_id, numero) do nothing;
        continue;
      end if;

      v_numero_externo := btrim(coalesce(v_linha -> 'pedido' ->> 'numero_externo', ''));
      if v_numero_externo = '' then
        raise exception 'pedido sem numero_externo';
      end if;

      v_data := (v_linha -> 'pedido' ->> 'data_venda')::timestamptz;
      v_status_proposto := v_linha -> 'pedido' ->> 'status';
      v_imposto := coalesce(
        (v_linha -> 'pedido' ->> 'imposto_bps')::integer,
        public.imposto_vigente_em(v_data::date),
        0
      );
      v_dados := v_linha || jsonb_build_object(
        'pedido',
        (v_linha -> 'pedido') || jsonb_build_object('imposto_bps', v_imposto)
      );

      select id into v_pedido_id
      from public.pedidos
      where loja_id = p_loja_id and numero_externo = v_numero_externo;

      v_anterior := null;
      v_erro := null;

      if v_pedido_id is null then
        v_resultado := 'novo';
      else
        select * into v_atual from public.pedidos where id = v_pedido_id;

        v_anterior := jsonb_build_object(
          'pedido',
            (select to_jsonb(p) from public.pedidos p where p.id = v_pedido_id),
          'itens',
            coalesce((
              select jsonb_agg(to_jsonb(i) order by i.chave_item)
              from public.itens_pedido i
              where i.pedido_id = v_pedido_id
            ), '[]'::jsonb),
          'lancamentos',
            coalesce((
              select jsonb_agg(
                to_jsonb(l) order by l.tipo, l.origem, l.chave_origem)
              from public.lancamentos l
              where l.pedido_id = v_pedido_id
            ), '[]'::jsonb)
        );

        if public.rank_status(v_status_proposto)
            < public.rank_status(v_atual.status) then
          v_resultado := 'erro';
          v_erro := 'status ' || v_status_proposto
            || ' regride em relacao a ' || v_atual.status;
        else
          v_igual_pedido :=
            v_atual.data_venda = v_data
            and v_atual.status = v_status_proposto
            and v_atual.imposto_bps = v_imposto
            and v_atual.qualidade is not distinct from (v_linha -> 'pedido' ->> 'qualidade');

          v_igual_itens := not exists (
            select 1
            from (
              select
                i ->> 'chave_item' as chave_item,
                (i ->> 'produto_id')::uuid as produto_id,
                i ->> 'sku_externo' as sku_externo,
                (i ->> 'quantidade')::integer as quantidade,
                (i ->> 'preco_unit')::bigint as preco_unit,
                coalesce(
                  (i ->> 'custo_unit')::bigint,
                  (
                    select c.custo from public.custo_vigente_em(
                      (i ->> 'produto_id')::uuid, v_data::date) c
                  )
                ) as custo_unit,
                coalesce(
                  (i ->> 'embalagem_unit')::bigint,
                  (
                    select c.embalagem from public.custo_vigente_em(
                      (i ->> 'produto_id')::uuid, v_data::date) c
                  )
                ) as embalagem_unit
              from jsonb_array_elements(
                coalesce(v_linha -> 'itens', '[]'::jsonb)) i
            ) canon
            full join public.itens_pedido atual
              on atual.pedido_id = v_pedido_id
              and atual.chave_item = canon.chave_item
            where canon.chave_item is null
              or atual.id is null
              or atual.produto_id is distinct from canon.produto_id
              or atual.sku_externo <> canon.sku_externo
              or atual.quantidade <> canon.quantidade
              or atual.preco_unit <> canon.preco_unit
              or atual.custo_unit is distinct from canon.custo_unit
              or atual.embalagem_unit is distinct from canon.embalagem_unit
          );

          v_igual_lanc := not exists (
            select 1
            from (
              select
                l ->> 'tipo' as tipo,
                l ->> 'origem' as origem,
                l ->> 'chave_origem' as chave_origem,
                (l ->> 'valor')::bigint as valor,
                (l ->> 'data')::date as data
              from jsonb_array_elements(
                coalesce(v_linha -> 'lancamentos', '[]'::jsonb)) l
            ) canon
            full join public.lancamentos atual
              on atual.pedido_id = v_pedido_id
              and atual.tipo = canon.tipo
              and atual.origem = canon.origem
              and atual.chave_origem = canon.chave_origem
            where canon.tipo is null
              or atual.id is null
              or atual.valor <> canon.valor
              or atual.data <> canon.data
          );

          if v_igual_pedido and v_igual_itens and v_igual_lanc then
            v_resultado := 'igual';
          else
            v_resultado := 'atualizado';
          end if;
        end if;
      end if;

      insert into public.importacao_linhas (
        importacao_id, numero, pedido_id, dados_canonicos,
        resultado, erro, anterior
      ) values (
        v_importacao, v_numero, v_pedido_id, v_dados,
        v_resultado, v_erro, v_anterior
      ) on conflict (importacao_id, numero) do nothing;
    exception when others then
      insert into public.importacao_linhas (
        importacao_id, numero, dados_canonicos, resultado, erro
      ) values (
        v_importacao, coalesce(v_numero, 2), v_linha, 'erro', sqlerrm
      ) on conflict (importacao_id, numero) do nothing;
    end;
  end loop;

  select jsonb_build_object(
    'total', count(*),
    'novos', count(*) filter (where resultado = 'novo'),
    'atualizados', count(*) filter (where resultado = 'atualizado'),
    'iguais', count(*) filter (where resultado = 'igual'),
    'erros', count(*) filter (where resultado = 'erro')
  ) into v_contagens
  from public.importacao_linhas
  where importacao_id = v_importacao;

  update public.importacoes
  set contagens = v_contagens
  where id = v_importacao;

  return jsonb_build_object(
    'importacao_id', v_importacao,
    'contagens', v_contagens
  );
end;
$$;

create function public.confirmar_importacao(p_importacao_id uuid)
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
        -- Regrediu entre a previa e a confirmacao: nao aplica esta linha.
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
        embalagem_unit = excluded.embalagem_unit;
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

create function public.desfazer_importacao(p_importacao_id uuid)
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
  v_ant jsonb;
  v_pedido_id uuid;
  v_desfeitos integer := 0;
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
  if v_import.status <> 'confirmada' then
    raise exception 'importacao nao esta confirmada';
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
    order by numero desc
  loop
    v_pedido_id := v_linha.pedido_id;
    if v_pedido_id is null then
      continue;
    end if;

    if v_linha.resultado = 'novo' then
      delete from public.pedidos where id = v_pedido_id;
    else
      v_ant := v_linha.anterior;
      if v_ant is null then
        continue;
      end if;

      update public.pedidos
      set numero_externo = v_ant -> 'pedido' ->> 'numero_externo',
          data_venda = (v_ant -> 'pedido' ->> 'data_venda')::timestamptz,
          status = v_ant -> 'pedido' ->> 'status',
          imposto_bps = (v_ant -> 'pedido' ->> 'imposto_bps')::integer,
          qualidade = v_ant -> 'pedido' ->> 'qualidade'
      where id = v_pedido_id;

      delete from public.itens_pedido where pedido_id = v_pedido_id;
      for v_item in
        select elem from jsonb_array_elements(
          coalesce(v_ant -> 'itens', '[]'::jsonb)) elem
      loop
        insert into public.itens_pedido (
          id, pedido_id, chave_item, produto_id, sku_externo, quantidade,
          preco_unit, custo_unit, embalagem_unit
        ) values (
          (v_item ->> 'id')::uuid,
          v_pedido_id,
          v_item ->> 'chave_item',
          (v_item ->> 'produto_id')::uuid,
          v_item ->> 'sku_externo',
          (v_item ->> 'quantidade')::integer,
          (v_item ->> 'preco_unit')::bigint,
          (v_item ->> 'custo_unit')::bigint,
          (v_item ->> 'embalagem_unit')::bigint
        );
      end loop;

      delete from public.lancamentos where pedido_id = v_pedido_id;
      for v_lanc in
        select elem from jsonb_array_elements(
          coalesce(v_ant -> 'lancamentos', '[]'::jsonb)) elem
      loop
        insert into public.lancamentos (
          id, pedido_id, tipo, valor, data, origem, chave_origem, importacao_id
        ) values (
          (v_lanc ->> 'id')::uuid,
          v_pedido_id,
          v_lanc ->> 'tipo',
          (v_lanc ->> 'valor')::bigint,
          (v_lanc ->> 'data')::date,
          v_lanc ->> 'origem',
          v_lanc ->> 'chave_origem',
          (v_lanc ->> 'importacao_id')::uuid
        );
      end loop;
    end if;

    v_desfeitos := v_desfeitos + 1;
  end loop;

  update public.importacoes
  set status = 'desfeita',
      contagens = contagens || jsonb_build_object('desfeitos', v_desfeitos)
  where id = p_importacao_id;

  return jsonb_build_object(
    'importacao_id', p_importacao_id,
    'desfeitos', v_desfeitos
  );
end;
$$;

revoke all on function public.rank_status(text) from public;
revoke all on function public.criar_previsualizacao(uuid, text, text, text, jsonb, uuid) from public;
revoke all on function public.confirmar_importacao(uuid) from public;
revoke all on function public.desfazer_importacao(uuid) from public;
grant execute on function public.rank_status(text) to authenticated;
grant execute on function public.criar_previsualizacao(uuid, text, text, text, jsonb, uuid) to authenticated;
grant execute on function public.confirmar_importacao(uuid) to authenticated;
grant execute on function public.desfazer_importacao(uuid) to authenticated;
