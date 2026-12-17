-- T6.1: metas mensais (docs/01-produto.md e docs/03-dados.md).
-- Total (plataforma nula) ou por plataforma; sobre faturamento
-- liquido, com meta de margem opcional. Escrita so admin/gerente;
-- operador le a meta de faturamento pela view operacional (sem a
-- coluna de margem), como faz com os itens.

create table public.metas (
  id uuid primary key default gen_random_uuid(),
  mes date not null check (mes = date_trunc('month', mes)::date),
  plataforma_id uuid references public.plataformas (id),
  faturamento bigint not null check (faturamento >= 0),
  margem bigint check (margem is null or margem >= 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Nulo tratado como valor: uma meta total por mes.
create unique index metas_escopo_unico
  on public.metas (
    mes,
    (coalesce(plataforma_id, '00000000-0000-0000-0000-000000000000'::uuid))
  );

create trigger metas_atualizar_atualizado_em
  before update on public.metas
  for each row execute function public.atualizar_atualizado_em();

alter table public.metas enable row level security;

create policy metas_ler
  on public.metas for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'leitor'])));
create policy metas_escrever
  on public.metas for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy metas_atualizar
  on public.metas for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy metas_apagar
  on public.metas for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

create view public.v_metas_operador as
select
  id, mes, plataforma_id, faturamento, criado_em, atualizado_em
from public.metas
where (select public.papel_atual()) = 'operador';
