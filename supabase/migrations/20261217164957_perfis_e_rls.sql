-- T1.2: convites e perfis. Papeis validos (docs/01-produto.md):
-- admin, gerente, operador, leitor. Gerir usuarios e so do admin.

alter table public.perfis_usuario
  add constraint perfis_papel_valido
  check (papel in ('admin', 'gerente', 'operador', 'leitor'));

-- Security definer: le perfis sem passar pela RLS da propria tabela,
-- evitando recursao nas policies abaixo.
create function public.eh_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.perfis_usuario
    where id = (select auth.uid())
      and papel = 'admin'
      and ativo
  );
$$;

create function public.criar_perfil_do_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  papel_do_convite text := new.raw_user_meta_data ->> 'papel';
begin
  insert into public.perfis_usuario (id, nome, papel)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'nome', ''),
      split_part(new.email, '@', 1),
      'Usuario'
    ),
    case
      when papel_do_convite in ('admin', 'gerente', 'operador', 'leitor')
        then papel_do_convite
      else 'leitor'
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.criar_perfil_do_usuario();

-- Papel/ativo/id so mudam por admin (ou sem sessao de usuario:
-- service_role/postgres tem auth.uid() nulo). Usuario comum so edita
-- o proprio nome. Nao usar current_user aqui: em funcao security
-- definer ele vira o dono da funcao, nao o papel da sessao.
create function public.proteger_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  if (select public.eh_administrador()) then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.papel is distinct from old.papel
    or new.ativo is distinct from old.ativo then
    raise exception 'sem permissao: papel, ativo e id so o administrador altera'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger perfis_usuario_proteger
  before update on public.perfis_usuario
  for each row execute function public.proteger_perfil();

drop policy perfis_usuario_ler_proprio on public.perfis_usuario;
drop policy perfis_usuario_atualizar_proprio on public.perfis_usuario;

create policy perfis_ler
  on public.perfis_usuario
  for select
  to authenticated
  using (
    (id = (select auth.uid()) and ativo)
    or (select public.eh_administrador())
  );

create policy perfis_atualizar_admin
  on public.perfis_usuario
  for update
  to authenticated
  using ((select public.eh_administrador()))
  with check ((select public.eh_administrador()));

create policy perfis_atualizar_proprio
  on public.perfis_usuario
  for update
  to authenticated
  using (id = (select auth.uid()) and ativo)
  with check (id = (select auth.uid()) and ativo);

-- Log de auditoria das acoes de gestao de usuarios (docs/02-arquitetura.md).
-- Gravado pelo servidor com service_role; leitura so do admin.
create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  acao text not null,
  entidade text not null,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger auditoria_atualizar_atualizado_em
  before update on public.auditoria
  for each row execute function public.atualizar_atualizado_em();

alter table public.auditoria enable row level security;

create policy auditoria_ler_admin
  on public.auditoria
  for select
  to authenticated
  using ((select public.eh_administrador()));
