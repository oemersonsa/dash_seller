-- Pos-roadmap: captura de SKU pelo modelo antes do primeiro traco.
-- Transacao com rollback.
begin;

insert into auth.users (
  id, aud, role, email, encrypted_password,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated',
    'admin@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Admin Teste","papel":"admin"}'::jsonb, now(), now()
  );

insert into public.plataformas (id, nome, slug)
values ('a1111111-1111-4111-8111-111111111111', 'Mercado Livre', 'mercado-livre');

insert into public.lojas (id, plataforma_id, nome)
values (
  'b2222222-2222-4222-8222-222222222222',
  'a1111111-1111-4111-8111-111111111111',
  'Loja Exemplo'
);

insert into public.produtos (id, sku_interno, nome)
values
  ('c1111111-1111-4111-8111-111111111111', 'VC', 'Caneca modelo VC'),
  ('c2222222-2222-4222-8222-222222222222', 'OUTRO', 'Produto de outro vinculo exato');

insert into public.custos_produto (produto_id, custo, embalagem, vigente_desde)
values ('c1111111-1111-4111-8111-111111111111', 3500, 200, '2026-01-01');

insert into public.impostos (aliquota_bps, vigente_desde)
values (600, '2026-01-01');

-- Vinculo exato tem precedencia sobre o prefixo.
insert into public.skus_plataforma (loja_id, sku_externo, produto_id)
values (
  'b2222222-2222-4222-8222-222222222222', 'VC-PRT-G',
  'c2222222-2222-4222-8222-222222222222'
);

do $$
declare
  v_loja uuid := 'b2222222-2222-4222-8222-222222222222';
  v_vc uuid := 'c1111111-1111-4111-8111-111111111111';
  v_outro uuid := 'c2222222-2222-4222-8222-222222222222';
  v_hash text := repeat('c', 64);
  v_linha jsonb;
  v_res jsonb;
  v_imp uuid;
  v_produto uuid;
  v_custo bigint;
  v_pend uuid;
  falhou boolean;
begin
  -- Importacao com SKU de variacao sem vinculo: resolve pelo modelo VC,
  -- registra o vinculo e nao gera pendencia.
  v_linha := jsonb_build_object(
    'numero', 2,
    'pedido', jsonb_build_object(
      'numero_externo', 'PX1',
      'data_venda', '2026-12-01T10:00:00-03:00',
      'status', 'entregue',
      'imposto_bps', null,
      'qualidade', null
    ),
    'itens', jsonb_build_array(jsonb_build_object(
      'chave_item', 'VC-AZM-M|MLB1',
      'produto_id', null,
      'sku_externo', 'VC-AZM-M',
      'quantidade', 1,
      'preco_unit', 10000,
      'custo_unit', null,
      'embalagem_unit', null
    )),
    'lancamentos', jsonb_build_array(jsonb_build_object(
      'tipo', 'venda', 'valor', 10000, 'data', '2026-12-01',
      'origem', 'teste_vendas', 'chave_origem', 'v-px1'
    ))
  );
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'px.xlsx', jsonb_build_array(v_linha));
  v_imp := (v_res ->> 'importacao_id')::uuid;
  perform public.confirmar_importacao(v_imp);

  select produto_id, custo_unit into v_produto, v_custo
  from public.itens_pedido i
  join public.pedidos p on p.id = i.pedido_id
  where p.numero_externo = 'PX1';
  if not found then
    raise exception 'item de PX1 nao encontrado';
  end if;
  if v_produto <> v_vc then
    raise exception 'prefixo VC deveria resolver para o produto VC, veio %', v_produto;
  end if;
  if v_custo <> 3500 then
    raise exception 'custo da vigencia nao aplicado apos captura por prefixo';
  end if;
  if not exists (
    select 1 from public.skus_plataforma
    where loja_id = v_loja and sku_externo = 'VC-AZM-M' and produto_id = v_vc
  ) then
    raise exception 'vinculo capturado nao foi registrado';
  end if;
  if exists (
    select 1 from public.pendencias
    where tipo = 'sku_sem_vinculo' and resolvida_em is null
  ) then
    raise exception 'captura por prefixo nao deveria gerar pendencia de sku';
  end if;

  -- Vinculo exato vence o prefixo.
  v_linha := jsonb_set(v_linha, '{pedido,numero_externo}', '"PX2"');
  v_linha := jsonb_set(
    v_linha, '{itens,0,sku_externo}', '"VC-PRT-G"');
  v_linha := jsonb_set(
    v_linha, '{itens,0,chave_item}', '"VC-PRT-G|MLB2"');
  v_linha := jsonb_set(
    v_linha, '{lancamentos,0,chave_origem}', '"v-px2"');
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'px2.xlsx', jsonb_build_array(v_linha));
  perform public.confirmar_importacao((v_res ->> 'importacao_id')::uuid);
  select produto_id into v_produto
  from public.itens_pedido i
  join public.pedidos p on p.id = i.pedido_id
  where p.numero_externo = 'PX2';
  if v_produto <> v_outro then
    raise exception 'vinculo exato deveria vencer o prefixo, veio %', v_produto;
  end if;

  -- Pendencia aberta de modelo ainda nao cadastrado: resolver so
  -- funciona depois que o produto com o sku_interno do modelo existe.
  v_linha := jsonb_set(v_linha, '{pedido,numero_externo}', '"PX3"');
  v_linha := jsonb_set(
    v_linha, '{itens,0,sku_externo}', '"XX-VERDE-G"');
  v_linha := jsonb_set(
    v_linha, '{itens,0,chave_item}', '"XX-VERDE-G|MLB3"');
  v_linha := jsonb_set(
    v_linha, '{lancamentos,0,chave_origem}', '"v-px3"');
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'px3.xlsx', jsonb_build_array(v_linha));
  perform public.confirmar_importacao((v_res ->> 'importacao_id')::uuid);

  select id into v_pend from public.pendencias
  where tipo = 'sku_sem_vinculo' and resolvida_em is null;
  if not found then
    raise exception 'modelo XX desconhecido deveria gerar pendencia';
  end if;

  falhou := false;
  begin
    perform public.resolver_pendencia(v_pend, null);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'resolver sem o produto do modelo deveria falhar';
  end if;

  insert into public.produtos (id, sku_interno, nome)
  values ('c3333333-3333-4333-8333-333333333333', 'XX', 'Modelo XX');

  perform public.resolver_pendencia(v_pend, null);
  select produto_id into v_produto
  from public.itens_pedido i
  join public.pedidos p on p.id = i.pedido_id
  where p.numero_externo = 'PX3';
  if v_produto <> 'c3333333-3333-4333-8333-333333333333' then
    raise exception 'resolver por prefixo nao vinculou o modelo XX';
  end if;
  if not exists (
    select 1 from public.skus_plataforma
    where loja_id = v_loja
      and sku_externo = 'XX-VERDE-G'
      and produto_id = 'c3333333-3333-4333-8333-333333333333'
  ) then
    raise exception 'resolver por prefixo nao registrou o vinculo';
  end if;
end $$;

rollback;
