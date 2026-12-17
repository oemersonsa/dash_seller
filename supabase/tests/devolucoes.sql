-- T4.1: devolucoes parciais/totais e cancelamento — status e margem.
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

insert into public.impostos (aliquota_bps, vigente_desde)
values (600, '2026-01-01');

insert into public.pedidos (
  id, loja_id, numero_externo, data_venda, status, imposto_bps
) values
  (
    'd1111111-1111-4111-8111-111111111111',
    'b2222222-2222-4222-8222-222222222222',
    'EX400', '2026-12-01T10:00:00-03', 'entregue', 600
  ),
  (
    'd2222222-2222-4222-8222-222222222222',
    'b2222222-2222-4222-8222-222222222222',
    'EX401', '2026-12-01T10:00:00-03', 'entregue', 600
  );

insert into public.itens_pedido (
  id, pedido_id, chave_item, produto_id, sku_externo, quantidade,
  preco_unit, custo_unit, embalagem_unit
) values
  (
    'e1111111-1111-4111-8111-111111111111',
    'd1111111-1111-4111-8111-111111111111', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 2,
    10000, 3500, 200
  ),
  (
    'e2222222-2222-4222-8222-222222222222',
    'd2222222-2222-4222-8222-222222222222', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1,
    10000, 3500, 200
  );

insert into public.lancamentos (pedido_id, tipo, valor, data, origem, chave_origem)
values
  ('d1111111-1111-4111-8111-111111111111', 'venda', 20000, '2026-12-01', 'teste', 'ex400-venda'),
  ('d1111111-1111-4111-8111-111111111111', 'comissao', -2800, '2026-12-01', 'teste', 'ex400-comissao'),
  ('d1111111-1111-4111-8111-111111111111', 'taxa_fixa', -800, '2026-12-01', 'teste', 'ex400-taxa'),
  ('d1111111-1111-4111-8111-111111111111', 'frete_vendedor', -2400, '2026-12-01', 'teste', 'ex400-frete'),
  ('d2222222-2222-4222-8222-222222222222', 'venda', 10000, '2026-12-01', 'teste', 'ex401-venda');

do $$
declare
  v_pedido400 uuid := 'd1111111-1111-4111-8111-111111111111';
  v_pedido401 uuid := 'd2222222-2222-4222-8222-222222222222';
  v_item400 uuid := 'e1111111-1111-4111-8111-111111111111';
  v_item401 uuid := 'e2222222-2222-4222-8222-222222222222';
  v_dev uuid;
  v_res jsonb;
  v_margem bigint;
  v_imposto bigint;
  v_custo bigint;
  v_status text;
  falhou boolean;
begin
  select margem into v_margem from public.v_pedido_margem
  where numero_externo = 'EX400';
  if not found then
    raise exception 'EX400 sem linha na view';
  end if;
  if v_margem <> 5400 then
    raise exception 'margem inicial de EX400 deveria ser 5400, veio %', v_margem;
  end if;

  -- Abertura parcial: status devolucao_aberta, margem ainda cheia.
  v_res := public.registrar_devolucao(
    v_pedido400, v_item400, 1, '2026-12-05', 'Avariada');
  v_dev := (v_res ->> 'devolucao_id')::uuid;
  if (v_res ->> 'status') <> 'devolucao_aberta' then
    raise exception 'abertura deveria mudar o status: %', v_res;
  end if;
  select margem into v_margem from public.v_pedido_margem
  where numero_externo = 'EX400';
  if v_margem <> 5400 then
    raise exception 'devolucao aberta nao deveria mexer na margem';
  end if;

  -- Quantidade acima do restante do item falha.
  falhou := false;
  begin
    perform public.registrar_devolucao(
      v_pedido400, v_item400, 2, '2026-12-05', 'A mais');
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'quantidade acima do restante passou';
  end if;

  -- Conclusao revendavel parcial: imposto e custo proporcionais.
  v_res := public.concluir_devolucao(v_dev, '2026-12-06', 'revendavel');
  if (v_res ->> 'status') <> 'devolvido_parcial' then
    raise exception 'retorno parcial revendavel deveria ser devolvido_parcial: %', v_res;
  end if;
  select margem, imposto_valor, custo_total
  into v_margem, v_imposto, v_custo
  from public.v_pedido_margem
  where numero_externo = 'EX400';
  if not found then
    raise exception 'EX400 sem linha apos retorno parcial';
  end if;
  if v_imposto <> 600 or v_custo <> 3500 or v_margem <> 9500 then
    raise exception 'parcial revendavel divergiu: imposto %, custo %, margem %',
      v_imposto, v_custo, v_margem;
  end if;

  -- Segunda unidade devolvida como perda: total devolvido, custo mantido.
  v_res := public.registrar_devolucao(
    v_pedido400, v_item400, 1, '2026-12-07', 'Quebrou no transporte');
  v_dev := (v_res ->> 'devolucao_id')::uuid;
  if (v_res ->> 'status') <> 'devolucao_aberta' then
    raise exception 'nova abertura deveria voltar a devolucao_aberta: %', v_res;
  end if;
  v_res := public.concluir_devolucao(v_dev, '2026-12-08', 'perda');
  if (v_res ->> 'status') <> 'devolvido' then
    raise exception 'retorno total deveria ser devolvido: %', v_res;
  end if;
  select margem, imposto_valor, custo_total
  into v_margem, v_imposto, v_custo
  from public.v_pedido_margem
  where numero_externo = 'EX400';
  if v_imposto <> 0 or v_custo <> 3500 or v_margem <> 10100 then
    raise exception 'total com perda divergiu: imposto %, custo %, margem %',
      v_imposto, v_custo, v_margem;
  end if;

  -- Cancelamento simples: status, imposto zerado, duplicidade barrada.
  v_res := public.registrar_cancelamento(
    v_pedido401, '2026-12-03', 'Cliente desistiu');
  if (v_res ->> 'status') <> 'cancelado' then
    raise exception 'cancelamento nao aplicou o status';
  end if;
  select margem, imposto_valor into v_margem, v_imposto
  from public.v_pedido_margem
  where numero_externo = 'EX401';
  if not found then
    raise exception 'EX401 sem linha na view';
  end if;
  if v_imposto <> 0 or v_margem <> 6300 then
    raise exception 'cancelado divergiu: imposto %, margem %', v_imposto, v_margem;
  end if;

  falhou := false;
  begin
    perform public.registrar_cancelamento(
      v_pedido401, '2026-12-04', 'De novo');
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'cancelamento duplicado passou';
  end if;

  falhou := false;
  begin
    perform public.registrar_devolucao(
      v_pedido401, v_item401, 1, '2026-12-05', 'Tarde demais');
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'devolucao em pedido cancelado passou';
  end if;

  -- Leitor nao registra devolucao.
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}',
    true
  );
  falhou := false;
  begin
    perform public.registrar_devolucao(
      v_pedido400, v_item400, 1, '2026-12-09', 'Leitor');
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'leitor conseguiu registrar devolucao';
  end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

rollback;
