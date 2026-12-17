-- T3.3: pendencias geradas na confirmacao e resolucao atualizando a margem.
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
  ),
  (
    '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated',
    'operador@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Operador Teste","papel":"operador"}'::jsonb, now(), now()
  ),
  (
    '66666666-6666-4666-8666-666666666666', 'authenticated', 'authenticated',
    'leitor@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Leitor Teste","papel":"leitor"}'::jsonb, now(), now()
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
values ('c3333333-3333-4333-8333-333333333333', 'CANECA-01', 'Caneca');

insert into public.produtos (id, sku_interno, nome)
values ('c4444444-4444-4444-8444-444444444444', 'ARRUELA-01', 'Arruela');

insert into public.skus_plataforma (loja_id, sku_externo, produto_id)
values (
  'b2222222-2222-4222-8222-222222222222', 'COM-VIN',
  'c4444444-4444-4444-8444-444444444444'
);

insert into public.custos_produto (produto_id, custo, embalagem, vigente_desde)
values ('c3333333-3333-4333-8333-333333333333', 3500, 200, '2026-01-01');

insert into public.impostos (aliquota_bps, vigente_desde)
values (600, '2026-01-01');

do $$
declare
  v_loja uuid := 'b2222222-2222-4222-8222-222222222222';
  v_produto uuid := 'c3333333-3333-4333-8333-333333333333';
  v_produto2 uuid := 'c4444444-4444-4444-8444-444444444444';
  v_hash text := repeat('b', 64);
  v_linha jsonb;
  v_res jsonb;
  v_imp uuid;
  v_pend uuid;
  v_item uuid;
  v_valor bigint;
  v_texto text;
  falhou boolean;
begin
  -- A) SKU sem vinculo: importacao gera a pendencia; resolver antes do
  -- vinculo falha; depois do vinculo, resolve e a margem aparece.
  v_linha := jsonb_build_object(
    'numero', 2,
    'pedido', jsonb_build_object(
      'numero_externo', 'EX300',
      'data_venda', '2026-12-01T10:00:00-03:00',
      'status', 'entregue',
      'imposto_bps', null,
      'qualidade', null
    ),
    'itens', jsonb_build_array(jsonb_build_object(
      'chave_item', 'SEM-VIN|MLB1',
      'produto_id', null,
      'sku_externo', 'SEM-VIN',
      'quantidade', 1,
      'preco_unit', 10000,
      'custo_unit', null,
      'embalagem_unit', null
    )),
    'lancamentos', jsonb_build_array(
      jsonb_build_object(
        'tipo', 'venda', 'valor', 10000, 'data', '2026-12-01',
        'origem', 'teste_vendas', 'chave_origem', 'v300'
      ),
      jsonb_build_object(
        'tipo', 'comissao', 'valor', -1400, 'data', '2026-12-01',
        'origem', 'teste_vendas', 'chave_origem', 'c300'
      )
    )
  );
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'a.xlsx', jsonb_build_array(v_linha));
  v_imp := (v_res ->> 'importacao_id')::uuid;
  perform public.confirmar_importacao(v_imp);

  select id, item_id into v_pend, v_item
  from public.pendencias
  where tipo = 'sku_sem_vinculo' and resolvida_em is null;
  if v_pend is null then
    raise exception 'confirmacao nao gerou pendencia de sku sem vinculo';
  end if;
  if (select count(*) from public.pendencias where tipo = 'sem_custo') <> 0 then
    raise exception 'sem vinculo nao deveria gerar pendencia de custo junto';
  end if;

  falhou := false;
  begin
    perform public.resolver_pendencia(v_pend, null);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'resolver sku sem vinculo cadastrado deveria falhar';
  end if;

  insert into public.skus_plataforma (loja_id, sku_externo, produto_id)
  values (v_loja, 'SEM-VIN', v_produto);

  perform public.resolver_pendencia(v_pend, null);
  if (select resolvida_em from public.pendencias where id = v_pend) is null then
    raise exception 'pendencia de sku nao foi resolvida';
  end if;
  select custo_unit into v_valor from public.itens_pedido where id = v_item;
  if v_valor <> 3500 then
    raise exception 'resolver sku deveria preencher o custo da vigencia';
  end if;
  select margem into v_valor from public.v_pedido_margem
  where numero_externo = 'EX300';
  if not found then
    raise exception 'EX300 sem linha na v_pedido_margem';
  end if;
  if v_valor <> 4300 then
    raise exception 'margem apos resolver o sku deveria ser 4300, veio %', v_valor;
  end if;

  -- B) Sem custo: produto vinculado sem custo vigente na data.
  v_linha := jsonb_build_object(
    'numero', 2,
    'pedido', jsonb_build_object(
      'numero_externo', 'EX301',
      'data_venda', '2026-12-01T10:00:00-03:00',
      'status', 'entregue',
      'imposto_bps', null,
      'qualidade', null
    ),
    'itens', jsonb_build_array(jsonb_build_object(
      'chave_item', 'COM-VIN|MLB2',
      'produto_id', v_produto2,
      'sku_externo', 'COM-VIN',
      'quantidade', 1,
      'preco_unit', 10000,
      'custo_unit', null,
      'embalagem_unit', null
    )),
    'lancamentos', jsonb_build_array(jsonb_build_object(
      'tipo', 'venda', 'valor', 10000, 'data', '2026-12-01',
      'origem', 'teste_vendas', 'chave_origem', 'v301'
    ))
  );
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'b.xlsx', jsonb_build_array(v_linha));
  perform public.confirmar_importacao((v_res ->> 'importacao_id')::uuid);

  select id, item_id into v_pend, v_item
  from public.pendencias
  where tipo = 'sem_custo' and resolvida_em is null;
  if v_pend is null then
    raise exception 'confirmacao nao gerou pendencia sem custo';
  end if;

  falhou := false;
  begin
    perform public.resolver_pendencia(v_pend, null);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'resolver sem custo antes do cadastro deveria falhar';
  end if;

  insert into public.custos_produto (produto_id, custo, embalagem, vigente_desde)
  values (v_produto2, 2000, 100, '2026-01-01');

  perform public.resolver_pendencia(v_pend, null);
  select custo_unit into v_valor from public.itens_pedido where id = v_item;
  if v_valor <> 2000 then
    raise exception 'resolver sem custo deveria preencher 2000, veio %', v_valor;
  end if;
  select margem into v_valor from public.v_pedido_margem
  where numero_externo = 'EX301';
  if not found then
    raise exception 'EX301 sem linha na v_pedido_margem';
  end if;
  if v_valor <> 7300 then
    raise exception 'margem apos resolver o custo deveria ser 7300, veio %', v_valor;
  end if;

  -- C) Conflito de status: manter o atual e aceitar o importado.
  v_linha := jsonb_build_object(
    'numero', 2,
    'pedido', jsonb_build_object(
      'numero_externo', 'EX300',
      'data_venda', '2026-12-01T10:00:00-03:00',
      'status', 'pago',
      'imposto_bps', null,
      'qualidade', null
    ),
    'itens', jsonb_build_array(jsonb_build_object(
      'chave_item', 'SEM-VIN|MLB1',
      'produto_id', v_produto,
      'sku_externo', 'SEM-VIN',
      'quantidade', 1,
      'preco_unit', 10000,
      'custo_unit', 3500,
      'embalagem_unit', 200
    )),
    'lancamentos', '[]'::jsonb
  );
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'c.xlsx', jsonb_build_array(v_linha));
  v_imp := (v_res ->> 'importacao_id')::uuid;
  perform public.confirmar_importacao(v_imp);

  select id into v_pend
  from public.pendencias
  where tipo = 'conflito_status' and resolvida_em is null;
  if v_pend is null then
    raise exception 'confirmacao nao gerou pendencia de conflito';
  end if;

  perform public.resolver_pendencia(v_pend, 'manter_atual');
  select status into v_texto from public.pedidos
  where numero_externo = 'EX300';
  if v_texto <> 'entregue' then
    raise exception 'manter_atual deveria preservar entregue, veio %', v_texto;
  end if;

  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'c2.xlsx', jsonb_build_array(v_linha));
  perform public.confirmar_importacao((v_res ->> 'importacao_id')::uuid);
  select id into v_pend
  from public.pendencias
  where tipo = 'conflito_status' and resolvida_em is null;
  if v_pend is null then
    raise exception 'segundo conflito nao gerou nova pendencia';
  end if;

  perform public.resolver_pendencia(v_pend, 'aceitar_importado');
  select status into v_texto from public.pedidos
  where numero_externo = 'EX300';
  if v_texto <> 'pago' then
    raise exception 'aceitar_importado deveria aplicar pago, veio %', v_texto;
  end if;

  -- D) Leitor nao resolve pendencia (novo conflito: pago -> pendente).
  v_linha := jsonb_set(v_linha, '{pedido,status}', '"pendente"');
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'd.xlsx', jsonb_build_array(v_linha));
  perform public.confirmar_importacao((v_res ->> 'importacao_id')::uuid);
  select id into v_pend
  from public.pendencias
  where tipo = 'conflito_status' and resolvida_em is null;
  if v_pend is null then
    raise exception 'terceiro conflito nao gerou pendencia';
  end if;

  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}',
    true
  );
  falhou := false;
  begin
    perform public.resolver_pendencia(v_pend, 'manter_atual');
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'leitor conseguiu resolver pendencia';
  end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);

  if (select resolvida_em from public.pendencias where id = v_pend) is not null then
    raise exception 'pendencia do leitor nao deveria ter sido resolvida';
  end if;
end $$;

rollback;
