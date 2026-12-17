-- T2.1: vigencia de custo/imposto e RLS do catalogo por papel.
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
  ),
  (
    '55555555-5555-4555-8555-555555555555', 'authenticated', 'authenticated',
    'gerente@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Gerente Teste","papel":"gerente"}'::jsonb, now(), now()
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

insert into public.skus_plataforma (loja_id, sku_externo, produto_id)
values (
  'b2222222-2222-4222-8222-222222222222',
  'ML-CANECA',
  'c3333333-3333-4333-8333-333333333333'
);

insert into public.custos_produto (produto_id, custo, embalagem, vigente_desde)
values
  ('c3333333-3333-4333-8333-333333333333', 3500, 200, '2026-01-01'),
  ('c3333333-3333-4333-8333-333333333333', 4200, 250, '2026-06-01');

insert into public.impostos (aliquota_bps, vigente_desde)
values (600, '2026-01-01'), (650, '2026-09-01');

-- Vigencia de custo: antes da primeira = sem custo; fronteira e inclusiva.
do $$
declare
  linha record;
begin
  if (select count(*) from public.custo_vigente_em(
        'c3333333-3333-4333-8333-333333333333', '2025-12-31')) <> 0 then
    raise exception 'custo antes da primeira vigencia deveria ser vazio';
  end if;

  select * into linha from public.custo_vigente_em(
    'c3333333-3333-4333-8333-333333333333', '2026-01-01');
  if not found then
    raise exception 'custo_vigente_em sem linha na fronteira inicial';
  end if;
  if linha.custo <> 3500 or linha.embalagem <> 200 then
    raise exception 'fronteira inicial deveria usar o custo de 2026-01-01';
  end if;

  select * into linha from public.custo_vigente_em(
    'c3333333-3333-4333-8333-333333333333', '2026-05-31');
  if linha.custo <> 3500 then
    raise exception '2026-05-31 deveria usar o custo anterior';
  end if;

  select * into linha from public.custo_vigente_em(
    'c3333333-3333-4333-8333-333333333333', '2026-06-01');
  if linha.custo <> 4200 or linha.embalagem <> 250 then
    raise exception 'fronteira 2026-06-01 deveria usar o custo novo';
  end if;

  select * into linha from public.custo_vigente_em(
    'c3333333-3333-4333-8333-333333333333', '2026-12-17');
  if linha.custo <> 4200 then
    raise exception 'apos a ultima vigencia deveria manter o custo novo';
  end if;
end $$;

-- Vigencia de imposto.
do $$
begin
  if public.imposto_vigente_em('2025-12-31') is not null then
    raise exception 'imposto antes da primeira vigencia deveria ser nulo';
  end if;
  if public.imposto_vigente_em('2026-01-01') <> 600 then
    raise exception 'fronteira inicial do imposto incorreta';
  end if;
  if public.imposto_vigente_em('2026-08-31') <> 600 then
    raise exception '2026-08-31 deveria usar a aliquota anterior';
  end if;
  if public.imposto_vigente_em('2026-09-01') <> 650 then
    raise exception 'fronteira 2026-09-01 deveria usar a aliquota nova';
  end if;
end $$;

-- Unicidades e formato do slug.
do $$
declare
  falhou boolean;
begin
  falhou := false;
  begin
    insert into public.custos_produto (produto_id, custo, vigente_desde)
    values ('c3333333-3333-4333-8333-333333333333', 1, '2026-06-01');
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'custo duplicado na mesma vigencia passou';
  end if;

  falhou := false;
  begin
    insert into public.skus_plataforma (loja_id, sku_externo, produto_id)
    values (
      'b2222222-2222-4222-8222-222222222222', 'ML-CANECA',
      'c3333333-3333-4333-8333-333333333333'
    );
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'sku externo duplicado na loja passou';
  end if;

  falhou := false;
  begin
    insert into public.produtos (sku_interno, nome)
    values ('CANECA-01', 'Caneca repetida');
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'sku_interno duplicado passou';
  end if;

  falhou := false;
  begin
    insert into public.plataformas (nome, slug)
    values ('Outra', 'Mercado Livre!');
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'slug fora do formato passou';
  end if;
end $$;

-- Operador: le catalogo e imposto, nao le custo (nem via funcao), nao escreve.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

do $$
declare
  falhou boolean;
begin
  if (select count(*) from public.produtos) <> 1 then
    raise exception 'operador deveria ler produtos';
  end if;
  if (select count(*) from public.impostos) <> 2 then
    raise exception 'operador deveria ler a aliquota de imposto';
  end if;
  if (select count(*) from public.custos_produto) <> 0 then
    raise exception 'operador leu custos';
  end if;
  if (select count(*) from public.custo_vigente_em(
        'c3333333-3333-4333-8333-333333333333', '2026-12-17')) <> 0 then
    raise exception 'operador obteve custo pela funcao de vigencia';
  end if;

  falhou := false;
  begin
    insert into public.custos_produto (produto_id, custo, vigente_desde)
    values ('c3333333-3333-4333-8333-333333333333', 1, '2026-10-01');
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'operador inseriu custo';
  end if;

  falhou := false;
  begin
    insert into public.produtos (sku_interno, nome)
    values ('NOVO-01', 'Produto novo');
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'operador inseriu produto';
  end if;
end $$;

reset role;

-- Leitor: le custo, nao escreve imposto.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}',
  true
);

do $$
declare
  falhou boolean;
begin
  if (select count(*) from public.custos_produto) <> 2 then
    raise exception 'leitor deveria ler custos';
  end if;

  falhou := false;
  begin
    insert into public.impostos (aliquota_bps, vigente_desde)
    values (700, '2026-12-01');
  exception when others then falhou := true;
  end;
  if not falhou then
    raise exception 'leitor inseriu imposto';
  end if;
end $$;

reset role;

-- Gerente: escreve custo e imposto.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}',
  true
);

insert into public.custos_produto (produto_id, custo, embalagem, vigente_desde)
values ('c3333333-3333-4333-8333-333333333333', 4300, 260, '2026-12-01');

do $$
begin
  if (select count(*) from public.custos_produto) <> 3 then
    raise exception 'gerente deveria inserir custo';
  end if;
  if (select c.custo from public.custo_vigente_em(
        'c3333333-3333-4333-8333-333333333333', '2026-12-17') c) <> 4300 then
    raise exception 'vigencia nova do gerente nao prevaleceu';
  end if;
end $$;

reset role;

-- Anonimo: nao le o catalogo.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

do $$
begin
  if (select count(*) from public.produtos) <> 0 then
    raise exception 'anonimo leu produtos';
  end if;
end $$;

reset role;

rollback;
