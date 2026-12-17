-- T5.2: resumo_periodo/serie_periodo iguais as somas da lista de pedidos.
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
values
  ('a1111111-1111-4111-8111-111111111111', 'Mercado Livre', 'mercado-livre'),
  ('a2222222-2222-4222-8222-222222222222', 'Shopee', 'shopee');

insert into public.lojas (id, plataforma_id, nome)
values
  (
    'b1111111-1111-4111-8111-111111111111',
    'a1111111-1111-4111-8111-111111111111', 'Loja ML'
  ),
  (
    'b2222222-2222-4222-8222-222222222222',
    'a2222222-2222-4222-8222-222222222222', 'Loja Shopee'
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
    'b1111111-1111-4111-8111-111111111111',
    'EX1', '2026-12-01T10:00:00-03', 'entregue', 600
  ),
  (
    'd2222222-2222-4222-8222-222222222222',
    'b1111111-1111-4111-8111-111111111111',
    'EX2', '2026-12-02T10:00:00-03', 'devolvido', 600
  ),
  (
    'd3333333-3333-4333-8333-333333333333',
    'b1111111-1111-4111-8111-111111111111',
    'EX4', '2026-12-03T10:00:00-03', 'cancelado', 600
  ),
  (
    'd4444444-4444-4444-8444-444444444444',
    'b2222222-2222-4222-8222-222222222222',
    'EX5', '2026-12-04T10:00:00-03', 'entregue', 600
  ),
  (
    'd5555555-5555-4555-8555-555555555555',
    'b1111111-1111-4111-8111-111111111111',
    'EX0', '2026-11-20T10:00:00-03', 'entregue', 600
  );

insert into public.itens_pedido (
  pedido_id, chave_item, produto_id, sku_externo, quantidade,
  preco_unit, custo_unit, embalagem_unit
) values
  (
    'd1111111-1111-4111-8111-111111111111', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1, 10000, 3500, 200
  ),
  (
    'd2222222-2222-4222-8222-222222222222', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1, 10000, 0, 200
  ),
  (
    'd3333333-3333-4333-8333-333333333333', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1, 10000, null, null
  ),
  (
    'd4444444-4444-4444-8444-444444444444', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'SH-CANECA', 1, 5000, 1000, 100
  ),
  (
    'd5555555-5555-4555-8555-555555555555', 'caneca',
    'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1, 10000, 3500, 200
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
  ('d2222222-2222-4222-8222-222222222222', 'frete_devolucao', -1200, '2026-12-03', 'teste', 'ex2-frete-dev'),
  ('d4444444-4444-4444-8444-444444444444', 'venda', 5000, '2026-12-04', 'teste', 'ex5-venda'),
  ('d5555555-5555-4555-8555-555555555555', 'venda', 10000, '2026-11-20', 'teste', 'ex0-venda'),
  ('d5555555-5555-4555-8555-555555555555', 'comissao', -1400, '2026-11-20', 'teste', 'ex0-comissao');

insert into public.devolucoes (
  pedido_id, item_id, quantidade, data_abertura, data_conclusao, motivo, condicao
)
select
  'd2222222-2222-4222-8222-222222222222', id, 1,
  '2026-12-03', '2026-12-05', 'Avariada', 'revendavel'
from public.itens_pedido
where pedido_id = 'd2222222-2222-4222-8222-222222222222';

do $$
declare
  v_res jsonb;
  v_lista jsonb;
begin
  v_res := public.resumo_periodo(
    '2026-12-01T00:00:00-03'::timestamptz,
    '2026-12-18T00:00:00-03'::timestamptz
  );
  if (v_res ->> 'faturamento_bruto')::bigint <> 35000
    or (v_res ->> 'faturamento_liquido')::bigint <> 15000
    or (v_res ->> 'margem')::bigint <> 3700
    or (v_res ->> 'margem_pct_bps')::integer <> 1057
    or (v_res ->> 'pedidos')::bigint <> 3
    or (v_res ->> 'unidades')::bigint <> 3
    or (v_res ->> 'ticket_medio')::bigint <> 5000
    or (v_res ->> 'cancelamentos')::bigint <> 1
    or (v_res ->> 'devolucoes')::bigint <> 1
    or (v_res ->> 'pedidos_prejuizo')::bigint <> 1 then
    raise exception 'resumo de dezembro divergiu: %', v_res;
  end if;

  if jsonb_array_length(v_res -> 'por_plataforma') <> 2
    or (v_res -> 'por_plataforma' -> 0 ->> 'plataforma_nome') <> 'Mercado Livre'
    or (v_res -> 'por_plataforma' -> 0 ->> 'faturamento_liquido')::bigint <> 10000
    or (v_res -> 'por_plataforma' -> 0 ->> 'dados_ate') <> '2026-12-03'
    or (v_res -> 'por_plataforma' -> 1 ->> 'plataforma_nome') <> 'Shopee' then
    raise exception 'por_plataforma divergiu: %', v_res -> 'por_plataforma';
  end if;

  -- Lista e painel batem para a mesma janela.
  v_lista := public.buscar_pedidos(
    null, null, null,
    '2026-12-01T00:00:00-03'::timestamptz,
    '2026-12-17T00:00:00-03'::timestamptz,
    null, 1, 20
  );
  if (v_lista ->> 'faturamento_total')::bigint
      <> (v_res ->> 'faturamento_bruto')::bigint
    or (v_lista ->> 'margem_total')::bigint
      <> (v_res ->> 'margem')::bigint then
    raise exception 'painel divergiu da lista: lista %, resumo %',
      v_lista -> 'faturamento_total', v_res -> 'faturamento_liquido';
  end if;

  -- Serie diaria: 17 baldes; anterior deslocado pela duracao (17 dias).
  v_res := public.serie_periodo(
    '2026-12-01T00:00:00-03'::timestamptz,
    '2026-12-18T00:00:00-03'::timestamptz,
    'dia'
  );
  if jsonb_array_length(v_res) <> 17 then
    raise exception 'serie deveria ter 17 baldes: %', v_res;
  end if;
  if (v_res -> 0 ->> 'atual_liquido')::bigint <> 10000
    or (v_res -> 0 ->> 'atual_margem')::bigint <> 2700
    or (v_res -> 0 ->> 'anterior_liquido')::bigint <> 0 then
    raise exception 'balde de 01/12 divergiu: %', v_res -> 0;
  end if;
  if (v_res -> 6 ->> 'anterior_liquido')::bigint <> 10000 then
    raise exception 'anterior de 07/12 deveria ser o liquido de 20/11: %',
      v_res -> 6;
  end if;

  -- Operador: faturamento igual, margem nula.
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
    true
  );
  v_res := public.resumo_periodo(
    '2026-12-01T00:00:00-03'::timestamptz,
    '2026-12-18T00:00:00-03'::timestamptz
  );
  if (v_res ->> 'faturamento_liquido')::bigint <> 15000
    or (v_res -> 'margem') <> 'null'::jsonb
    or (v_res -> 'margem_pct_bps') <> 'null'::jsonb then
    raise exception 'resumo do operador divergiu: %', v_res;
  end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

rollback;
