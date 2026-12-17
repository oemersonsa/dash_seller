-- T3.4: buscar_pedidos — linhas e totais da mesma consulta.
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

insert into public.pedidos (
  id, loja_id, numero_externo, data_venda, status, imposto_bps
) values
  (
    'd1111111-1111-4111-8111-111111111111',
    'b2222222-2222-4222-8222-222222222222',
    'EX1', '2026-12-01T10:00:00-03', 'entregue', 600
  ),
  (
    'd2222222-2222-4222-8222-222222222222',
    'b2222222-2222-4222-8222-222222222222',
    'EX2', '2026-12-02T10:00:00-03', 'devolvido', 600
  );

insert into public.itens_pedido (
  pedido_id, chave_item, produto_id, sku_externo, quantidade,
  preco_unit, custo_unit, embalagem_unit
) values
  (
    'd1111111-1111-4111-8111-111111111111', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1,
    10000, 3500, 200
  ),
  (
    'd2222222-2222-4222-8222-222222222222', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1,
    10000, 0, 200
  );

insert into public.lancamentos (pedido_id, tipo, valor, data, origem, chave_origem)
values
  ('d1111111-1111-4111-8111-111111111111', 'venda', 10000, '2026-12-01', 'teste', 'ex1-venda'),
  ('d1111111-1111-4111-8111-111111111111', 'comissao', -1400, '2026-12-01', 'teste', 'ex1-comissao'),
  ('d1111111-1111-4111-8111-111111111111', 'taxa_fixa', -400, '2026-12-01', 'teste', 'ex1-taxa'),
  ('d1111111-1111-4111-8111-111111111111', 'frete_vendedor', -1200, '2026-12-01', 'teste', 'ex1-frete'),
  ('d2222222-2222-4222-8222-222222222222', 'venda', 10000, '2026-12-02', 'teste', 'ex2-venda'),
  ('d2222222-2222-4222-8222-222222222222', 'comissao', -1400, '2026-12-02', 'teste', 'ex2-comissao'),
  ('d2222222-2222-4222-8222-222222222222', 'taxa_fixa', -400, '2026-12-02', 'teste', 'ex2-taxa'),
  ('d2222222-2222-4222-8222-222222222222', 'frete_vendedor', -1200, '2026-12-02', 'teste', 'ex2-frete'),
  ('d2222222-2222-4222-8222-222222222222', 'reembolso', -10000, '2026-12-03', 'teste', 'ex2-reembolso'),
  ('d2222222-2222-4222-8222-222222222222', 'estorno_taxa', 1800, '2026-12-03', 'teste', 'ex2-estorno'),
  ('d2222222-2222-4222-8222-222222222222', 'frete_devolucao', -1200, '2026-12-03', 'teste', 'ex2-frete-dev');

do $$
declare
  v_res jsonb;
begin
  v_res := public.buscar_pedidos();
  if (v_res ->> 'total')::bigint <> 2
    or (v_res ->> 'faturamento_total')::bigint <> 20000
    or (v_res ->> 'margem_total')::bigint <> 100 then
    raise exception 'totais gerais divergem: %', v_res;
  end if;

  v_res := public.buscar_pedidos(
    null, null, null, null, null, 'EX1', 1, 20);
  if (v_res ->> 'total')::bigint <> 1
    or (v_res ->> 'margem_total')::bigint <> 2700
    or (v_res -> 'pedidos' -> 0 ->> 'numero_externo') <> 'EX1'
    or (v_res -> 'pedidos' -> 0 ->> 'margem')::bigint <> 2700 then
    raise exception 'busca EX1 divergiu: %', v_res;
  end if;

  v_res := public.buscar_pedidos(
    null, null, 'devolvido', null, null, null, 1, 20);
  if (v_res ->> 'total')::bigint <> 1
    or (v_res ->> 'margem_total')::bigint <> -2600 then
    raise exception 'filtro por status divergiu: %', v_res;
  end if;

  v_res := public.buscar_pedidos(
    null, null, null, null, null, null, 2, 1);
  if jsonb_array_length(v_res -> 'pedidos') <> 1
    or (v_res -> 'pedidos' -> 0 ->> 'numero_externo') <> 'EX1' then
    raise exception 'pagina 2 divergiu: %', v_res;
  end if;

  -- Operador: mesmo faturamento, margem nula (sem acesso).
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
    true
  );
  v_res := public.buscar_pedidos();
  if (v_res ->> 'total')::bigint <> 2
    or (v_res ->> 'faturamento_total')::bigint <> 20000
    or (v_res -> 'margem_total') <> 'null'::jsonb
    or (v_res -> 'pedidos' -> 0 -> 'margem') <> 'null'::jsonb
    or (v_res -> 'pedidos' -> 0 ->> 'faturamento_bruto')::bigint <> 10000 then
    raise exception 'visao do operador divergiu: %', v_res;
  end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

rollback;
