-- T6.1: metas — unicidade por escopo, RLS por papel e view do operador.
-- Transacao com rollback.
begin;

insert into auth.users (
  id, aud, role, email, encrypted_password,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    '55555555-5555-4555-8555-555555555555', 'authenticated', 'authenticated',
    'gerente@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Gerente Teste","papel":"gerente"}'::jsonb, now(), now()
  ),
  (
    '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated',
    'operador@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Operador Teste","papel":"operador"}'::jsonb, now(), now()
  );

insert into public.plataformas (id, nome, slug)
values ('a1111111-1111-4111-8111-111111111111', 'Mercado Livre', 'mercado-livre');

do $$
declare
  falhou boolean;
begin
  -- Gerente insere a meta total e a de plataforma.
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}',
    true
  );
  insert into public.metas (mes, plataforma_id, faturamento, margem)
  values ('2026-12-01', null, 1000000, 200000);
  insert into public.metas (mes, plataforma_id, faturamento, margem)
  values ('2026-12-01', 'a1111111-1111-4111-8111-111111111111', 600000, null);

  -- Duplicar o escopo total falha.
  falhou := false;
  begin
    insert into public.metas (mes, plataforma_id, faturamento)
    values ('2026-12-01', null, 1);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'meta total duplicada passou';
  end if;

  -- Mes fora do dia 1 falha.
  falhou := false;
  begin
    insert into public.metas (mes, plataforma_id, faturamento)
    values ('2026-12-02', null, 1);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'meta fora do dia 1 passou';
  end if;

  -- Operador nao escreve, nao le a tabela, mas le a view operacional.
  perform set_config(
    'request.jwt.claims',
    '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
    true
  );
  falhou := false;
  begin
    insert into public.metas (mes, plataforma_id, faturamento)
    values ('2027-01-01', null, 1);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'operador inseriu meta';
  end if;

  if (select count(*) from public.metas) <> 0 then
    raise exception 'operador leu a tabela metas';
  end if;
  if (select count(*) from public.v_metas_operador) <> 2 then
    raise exception 'operador deveria ler 2 metas pela view';
  end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

rollback;
