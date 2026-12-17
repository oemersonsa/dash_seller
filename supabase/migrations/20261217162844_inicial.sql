-- T0.2: base inicial. As demais tabelas de docs/03-dados.md entram
-- nas migrations das tarefas das suas features.

create function public.atualizar_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

create table public.perfis_usuario (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  papel text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger perfis_usuario_atualizar_atualizado_em
  before update on public.perfis_usuario
  for each row execute function public.atualizar_atualizado_em();

alter table public.perfis_usuario enable row level security;

create policy perfis_usuario_ler_proprio
  on public.perfis_usuario
  for select
  to authenticated
  using (id = (select auth.uid()));

create policy perfis_usuario_atualizar_proprio
  on public.perfis_usuario
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
