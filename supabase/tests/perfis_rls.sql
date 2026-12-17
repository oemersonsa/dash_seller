-- T1.2: prova por perfil o que cada papel enxerga/faz em perfis_usuario.
-- Roda dentro de transacao e desfaz tudo no fim (rollback).
begin;

-- Fixtures: o trigger on_auth_user_created cria os perfis.
insert into auth.users (
  id, aud, role, email, encrypted_password,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated',
    'admin@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Admin Teste","papel":"admin"}'::jsonb, now(), now()
  ),
  (
    '22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated',
    'operadora@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Operadora Teste","papel":"operador"}'::jsonb, now(), now()
  ),
  (
    '33333333-3333-3333-3333-333333333333', 'authenticated', 'authenticated',
    'terceiro@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, now(), now()
  ),
  (
    '44444444-4444-4444-4444-444444444444', 'authenticated', 'authenticated',
    'inativo@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Admin Inativo","papel":"admin"}'::jsonb, now(), now()
  );

do $$
begin
  if (select count(*) from public.perfis_usuario) <> 4 then
    raise exception 'trigger deveria criar 4 perfis';
  end if;
  if (select papel from public.perfis_usuario
        where id = '11111111-1111-1111-1111-111111111111') <> 'admin' then
    raise exception 'papel do convite do admin nao foi aplicado';
  end if;
  if (select nome from public.perfis_usuario
        where id = '11111111-1111-1111-1111-111111111111') <> 'Admin Teste' then
    raise exception 'nome do convite nao foi aplicado';
  end if;
  if (select papel from public.perfis_usuario
        where id = '33333333-3333-3333-3333-333333333333') <> 'leitor' then
    raise exception 'usuario sem convite deveria cair no papel leitor';
  end if;
  if (select nome from public.perfis_usuario
        where id = '33333333-3333-3333-3333-333333333333') <> 'terceiro' then
    raise exception 'nome deveria vir do prefixo do e-mail';
  end if;
end $$;

update public.perfis_usuario
set ativo = false
where id = '44444444-4444-4444-4444-444444444444';

-- Operador: le so o proprio perfil.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}',
  true
);

do $$
begin
  if (select count(*) from public.perfis_usuario) <> 1 then
    raise exception 'operador deveria ler somente o proprio perfil';
  end if;
  if (select count(*) from public.perfis_usuario
        where id <> '22222222-2222-2222-2222-222222222222') <> 0 then
    raise exception 'operador leu perfil de outra pessoa';
  end if;
end $$;

-- Operador: edita o proprio nome.
update public.perfis_usuario
set nome = 'Operadora Renomeada'
where id = '22222222-2222-2222-2222-222222222222';

do $$
begin
  if (select nome from public.perfis_usuario
        where id = '22222222-2222-2222-2222-222222222222')
      <> 'Operadora Renomeada' then
    raise exception 'operador nao conseguiu editar o proprio nome';
  end if;
end $$;

-- Operador: nao se promove a admin.
do $$
declare
  falhou boolean := false;
begin
  begin
    update public.perfis_usuario
    set papel = 'admin'
    where id = '22222222-2222-2222-2222-222222222222';
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'operador conseguiu mudar o proprio papel';
  end if;
  if (select papel from public.perfis_usuario
        where id = '22222222-2222-2222-2222-222222222222') <> 'operador' then
    raise exception 'papel da operadora mudou';
  end if;
end $$;

-- Operador: nao muda o proprio ativo.
do $$
declare
  falhou boolean := false;
begin
  begin
    update public.perfis_usuario
    set ativo = false
    where id = '22222222-2222-2222-2222-222222222222';
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'operador conseguiu mudar o proprio ativo';
  end if;
end $$;

-- Operador: nao insere perfil.
do $$
declare
  falhou boolean := false;
begin
  begin
    insert into public.perfis_usuario (id, nome, papel)
    values ('99999999-9999-9999-9999-999999999999', 'Intrusa', 'admin');
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'operador conseguiu inserir um perfil';
  end if;
end $$;

-- Operador: nao apaga perfil.
delete from public.perfis_usuario
where id = '33333333-3333-3333-3333-333333333333';

reset role;

do $$
begin
  if (select count(*) from public.perfis_usuario) <> 4 then
    raise exception 'operador apagou um perfil';
  end if;
end $$;

-- Anonimo: nao le nada.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

do $$
begin
  if (select count(*) from public.perfis_usuario) <> 0 then
    raise exception 'anonimo leu perfis';
  end if;
end $$;

reset role;

-- Admin inativo: nao le nem o proprio perfil.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}',
  true
);

do $$
begin
  if (select count(*) from public.perfis_usuario) <> 0 then
    raise exception 'admin inativo deveria ler zero perfis';
  end if;
end $$;

reset role;

-- Admin: le todos e gerencia papel/ativo de outras pessoas.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}',
  true
);

do $$
begin
  if (select count(*) from public.perfis_usuario) <> 4 then
    raise exception 'admin deveria ler todos os perfis';
  end if;
end $$;

update public.perfis_usuario
set papel = 'gerente'
where id = '33333333-3333-3333-3333-333333333333';

do $$
begin
  if (select papel from public.perfis_usuario
        where id = '33333333-3333-3333-3333-333333333333') <> 'gerente' then
    raise exception 'admin nao conseguiu mudar o papel de outro usuario';
  end if;
end $$;

reset role;

-- Auditoria: operador nao le; admin le.
insert into public.auditoria (usuario_id, acao, entidade, depois)
values (
  '11111111-1111-1111-1111-111111111111',
  'teste', 'perfis_usuario', '{}'::jsonb
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}',
  true
);

do $$
begin
  if (select count(*) from public.auditoria) <> 0 then
    raise exception 'operador leu a auditoria';
  end if;
end $$;

select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}',
  true
);

do $$
begin
  if (select count(*) from public.auditoria) <> 1 then
    raise exception 'admin deveria ler a auditoria';
  end if;
end $$;

reset role;

rollback;
