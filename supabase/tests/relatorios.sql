-- T7.1: fechamento guarda a foto, ranking e acesso por papel.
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

insert into public.impostos (aliquota_bps, vigente_desde)
values (600, '2026-01-01');

insert into public.metas (mes, plataforma_id, faturamento, margem)
values ('2026-12-01', null, 1000000, 200000);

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
  'c3333333-3333-4333-8333-333333333333', 'ML-CANECA', 1, 10000, 3500, 200
);

insert into public.lancamentos (pedido_id, tipo, valor, data, origem, chave_origem)
values
  ('d1111111-1111-4111-8111-111111111111', 'venda', 10000, '2026-12-01', 'teste', 'v1'),
  ('d1111111-1111-4111-8111-111111111111', 'comissao', -1400, '2026-12-01', 'teste', 'c1'),
  ('d1111111-1111-4111-8111-111111111111', 'taxa_fixa', -400, '2026-12-01', 'teste', 't1'),
  ('d1111111-1111-4111-8111-111111111111', 'frete_vendedor', -1200, '2026-12-01', 'teste', 'f1');

do $$
declare
  v_res jsonb;
  v_foto jsonb;
  falhou boolean;
begin
  v_res := public.ranking_produtos(
    '2026-12-01T00:00:00-03'::timestamptz,
    '2027-01-01T00:00:00-03'::timestamptz
  );
  if (v_res -> 'por_faturamento' -> 0 ->> 'sku_interno') <> 'CANECA-01'
    or (v_res -> 'por_faturamento' -> 0 ->> 'faturamento')::bigint <> 10000
    or (v_res -> 'por_margem' -> 0 ->> 'margem_direta')::bigint <> 6300 then
    raise exception 'ranking divergiu: %', v_res;
  end if;

  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
    true
  );

  perform public.fechar_mes('2026-12-01', null);
  select foto into v_foto from public.fechamentos
  where mes = '2026-12-01' and plataforma_id is null;
  if not found then
    raise exception 'fechamento nao gravou a foto';
  end if;
  if (v_foto ->> 'faturamento_liquido')::bigint <> 10000
    or (v_foto ->> 'margem')::bigint <> 2700
    or (v_foto ->> 'meta_faturamento')::bigint <> 1000000 then
    raise exception 'foto divergiu: %', v_foto;
  end if;

  falhou := false;
  begin
    perform public.fechar_mes('2026-12-01', null);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'fechar mes ja fechado deveria falhar';
  end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);

  -- Mudanca retroativa nao altera a foto.
  insert into public.lancamentos (pedido_id, tipo, valor, data, origem, chave_origem)
  values (
    'd1111111-1111-4111-8111-111111111111', 'ajuste', -1000,
    '2026-12-10', 'teste', 'ajuste-retroativo'
  );
  select foto into v_foto from public.fechamentos
  where mes = '2026-12-01' and plataforma_id is null;
  if (v_foto ->> 'margem')::bigint <> 2700 then
    raise exception 'foto mudou apos lancamento retroativo: %', v_foto;
  end if;

  -- Operador nao le o fechamento nem fecha mes.
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
    true
  );
  if (select count(*) from public.fechamentos) <> 0 then
    raise exception 'operador leu o fechamento';
  end if;
  falhou := false;
  begin
    perform public.fechar_mes('2026-11-01', null);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'operador conseguiu fechar mes';
  end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);

  -- Reabrir remove a foto e permite fechar de novo com os numeros novos.
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
    true
  );
  perform public.reabrir_mes('2026-12-01', null);
  if (select count(*) from public.fechamentos) <> 0 then
    raise exception 'reabrir nao removeu o fechamento';
  end if;
  perform public.fechar_mes('2026-12-01', null);
  select foto into v_foto from public.fechamentos
  where mes = '2026-12-01' and plataforma_id is null;
  if (v_foto ->> 'margem')::bigint <> 1700 then
    raise exception 'novo fechamento deveria ter margem 1700: %', v_foto;
  end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

rollback;
