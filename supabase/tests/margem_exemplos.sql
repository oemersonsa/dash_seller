-- T3.1: os 4 exemplos obrigatorios de docs/01-produto.md na v_pedido_margem
-- (valores em centavos) e a separacao de leitura do operador.
-- Roda dentro de transacao e desfaz tudo no fim (rollback).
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

-- Exemplo 1: venda normal (entregue), imposto 6%.
insert into public.pedidos (
  id, loja_id, numero_externo, data_venda, status, imposto_bps
) values (
  'd1111111-1111-4111-8111-111111111111',
  'b2222222-2222-4222-8222-222222222222',
  'EX1', '2026-12-01T10:00:00-03', 'entregue', 600
);
insert into public.itens_pedido (
  pedido_id, chave_item, produto_id, sku_externo, quantidade,
  preco_unit, custo_unit, embalagem_unit
) values (
  'd1111111-1111-4111-8111-111111111111', 'caneca',
  'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1,
  10000, 3500, 200
);
insert into public.lancamentos (pedido_id, tipo, valor, data, origem, chave_origem)
values
  ('d1111111-1111-4111-8111-111111111111', 'venda', 10000, '2026-12-01', 'teste', 'ex1-venda'),
  ('d1111111-1111-4111-8111-111111111111', 'comissao', -1400, '2026-12-01', 'teste', 'ex1-comissao'),
  ('d1111111-1111-4111-8111-111111111111', 'taxa_fixa', -400, '2026-12-01', 'teste', 'ex1-taxa'),
  ('d1111111-1111-4111-8111-111111111111', 'frete_vendedor', -1200, '2026-12-01', 'teste', 'ex1-frete');

-- Exemplo 2: devolvida revendavel (custo do produto zerado no item).
insert into public.pedidos (
  id, loja_id, numero_externo, data_venda, status, imposto_bps
) values (
  'd2222222-2222-4222-8222-222222222222',
  'b2222222-2222-4222-8222-222222222222',
  'EX2', '2026-12-01T10:00:00-03', 'devolvido', 600
);
insert into public.itens_pedido (
  pedido_id, chave_item, produto_id, sku_externo, quantidade,
  preco_unit, custo_unit, embalagem_unit
) values (
  'd2222222-2222-4222-8222-222222222222', 'caneca',
  'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1,
  10000, 0, 200
);
insert into public.lancamentos (pedido_id, tipo, valor, data, origem, chave_origem)
values
  ('d2222222-2222-4222-8222-222222222222', 'venda', 10000, '2026-12-02', 'teste', 'ex2-venda'),
  ('d2222222-2222-4222-8222-222222222222', 'comissao', -1400, '2026-12-02', 'teste', 'ex2-comissao'),
  ('d2222222-2222-4222-8222-222222222222', 'taxa_fixa', -400, '2026-12-02', 'teste', 'ex2-taxa'),
  ('d2222222-2222-4222-8222-222222222222', 'frete_vendedor', -1200, '2026-12-02', 'teste', 'ex2-frete'),
  ('d2222222-2222-4222-8222-222222222222', 'reembolso', -10000, '2026-12-03', 'teste', 'ex2-reembolso'),
  ('d2222222-2222-4222-8222-222222222222', 'estorno_taxa', 1800, '2026-12-03', 'teste', 'ex2-estorno'),
  ('d2222222-2222-4222-8222-222222222222', 'frete_devolucao', -1200, '2026-12-03', 'teste', 'ex2-frete-dev');

-- Exemplo 3: devolvida com perda (custo mantido no item).
insert into public.pedidos (
  id, loja_id, numero_externo, data_venda, status, imposto_bps
) values (
  'd3333333-3333-4333-8333-333333333333',
  'b2222222-2222-4222-8222-222222222222',
  'EX3', '2026-12-01T10:00:00-03', 'devolvido', 600
);
insert into public.itens_pedido (
  pedido_id, chave_item, produto_id, sku_externo, quantidade,
  preco_unit, custo_unit, embalagem_unit
) values (
  'd3333333-3333-4333-8333-333333333333', 'caneca',
  'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1,
  10000, 3500, 200
);
insert into public.lancamentos (pedido_id, tipo, valor, data, origem, chave_origem)
values
  ('d3333333-3333-4333-8333-333333333333', 'venda', 10000, '2026-12-02', 'teste', 'ex3-venda'),
  ('d3333333-3333-4333-8333-333333333333', 'comissao', -1400, '2026-12-02', 'teste', 'ex3-comissao'),
  ('d3333333-3333-4333-8333-333333333333', 'taxa_fixa', -400, '2026-12-02', 'teste', 'ex3-taxa'),
  ('d3333333-3333-4333-8333-333333333333', 'frete_vendedor', -1200, '2026-12-02', 'teste', 'ex3-frete'),
  ('d3333333-3333-4333-8333-333333333333', 'reembolso', -10000, '2026-12-03', 'teste', 'ex3-reembolso'),
  ('d3333333-3333-4333-8333-333333333333', 'estorno_taxa', 1800, '2026-12-03', 'teste', 'ex3-estorno'),
  ('d3333333-3333-4333-8333-333333333333', 'frete_devolucao', -1200, '2026-12-03', 'teste', 'ex3-frete-dev');

-- Exemplo 4: cancelada sem cobranca nenhuma.
insert into public.pedidos (
  id, loja_id, numero_externo, data_venda, status, imposto_bps
) values (
  'd4444444-4444-4444-8444-444444444444',
  'b2222222-2222-4222-8222-222222222222',
  'EX4', '2026-12-01T10:00:00-03', 'cancelado', 600
);
insert into public.itens_pedido (
  pedido_id, chave_item, produto_id, sku_externo, quantidade,
  preco_unit, custo_unit, embalagem_unit
) values (
  'd4444444-4444-4444-8444-444444444444', 'caneca',
  'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1,
  10000, null, null
);

do $$
declare
  linha record;
begin
  select * into linha from public.v_pedido_margem
  where numero_externo = 'EX1';
  if not found then
    raise exception 'EX1 sem linha na v_pedido_margem';
  end if;
  if linha.faturamento_bruto <> 10000 or linha.soma_lancamentos <> 7000
    or linha.custo_total <> 3500 or linha.embalagem_total <> 200
    or linha.imposto_valor <> 600 or linha.margem <> 2700
    or linha.margem_pct_bps <> 2700 or linha.margem_provisoria then
    raise exception 'EX1 divergiu: %', linha;
  end if;

  select * into linha from public.v_pedido_margem
  where numero_externo = 'EX2';
  if not found then
    raise exception 'EX2 sem linha na v_pedido_margem';
  end if;
  if linha.imposto_valor <> 0 or linha.margem <> -2600
    or linha.margem_pct_bps <> -2600 then
    raise exception 'EX2 divergiu: %', linha;
  end if;

  select * into linha from public.v_pedido_margem
  where numero_externo = 'EX3';
  if not found then
    raise exception 'EX3 sem linha na v_pedido_margem';
  end if;
  if linha.imposto_valor <> 0 or linha.margem <> -6100
    or linha.margem_pct_bps <> -6100 then
    raise exception 'EX3 divergiu: %', linha;
  end if;

  select * into linha from public.v_pedido_margem
  where numero_externo = 'EX4';
  if not found then
    raise exception 'EX4 sem linha na v_pedido_margem';
  end if;
  if linha.soma_lancamentos <> 0 or linha.imposto_valor <> 0
    or linha.margem <> 0 or linha.margem_pct_bps <> 0
    or not linha.margem_provisoria then
    raise exception 'EX4 divergiu: %', linha;
  end if;
end $$;

-- Checks de dominio: status e tipo validos, sinal do lancamento.
do $$
declare
  falhou boolean;
begin
  falhou := false;
  begin
    insert into public.pedidos (loja_id, numero_externo, data_venda, status, imposto_bps)
    values (
      'b2222222-2222-4222-8222-222222222222', 'EX-INVALIDO',
      now(), 'foo', 600
    );
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'status invalido passou';
  end if;

  falhou := false;
  begin
    insert into public.lancamentos (pedido_id, tipo, valor, data, origem, chave_origem)
    values (
      'd1111111-1111-4111-8111-111111111111', 'comissao', 100,
      '2026-12-01', 'teste', 'ex1-comissao-positiva'
    );
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'comissao positiva passou';
  end if;
end $$;

-- Operador: ve pedidos e itens operacionais, nao ve margem nem custos.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

do $$
begin
  if (select count(*) from public.pedidos) <> 4 then
    raise exception 'operador deveria ler os pedidos';
  end if;
  if (select count(*) from public.v_pedido_margem) <> 0 then
    raise exception 'operador leu a v_pedido_margem';
  end if;
  if (select count(*) from public.itens_pedido) <> 0 then
    raise exception 'operador leu itens_pedido direto';
  end if;
  if (select count(*) from public.v_itens_pedido_operador) <> 4 then
    raise exception 'operador deveria ler itens pela view operacional';
  end if;
  if (select count(*) from public.lancamentos) <> 18 then
    raise exception 'operador deveria ler os lancamentos do extrato';
  end if;
end $$;

reset role;

rollback;
