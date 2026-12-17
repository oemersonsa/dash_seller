-- T2.1: plataformas, lojas, produtos, SKUs, custos e impostos (docs/03-dados.md).
-- Dinheiro em centavos (bigint); aliquota em pontos-base. Nome/papel das
-- policies segue a matriz de docs/01-produto.md: operador nao le custo;
-- editar catalogo, custos e impostos e so de admin/gerente.

create function public.papel_atual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select papel
  from public.perfis_usuario
  where id = (select auth.uid())
    and ativo;
$$;

create function public.perfil_tem_papel(papeis text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.papel_atual()) = any (papeis);
$$;

create table public.plataformas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (btrim(nome) <> ''),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.lojas (
  id uuid primary key default gen_random_uuid(),
  plataforma_id uuid not null references public.plataformas (id),
  nome text not null check (btrim(nome) <> ''),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index lojas_plataforma_id_idx on public.lojas (plataforma_id);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  sku_interno text not null unique check (btrim(sku_interno) <> ''),
  nome text not null check (btrim(nome) <> ''),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.skus_plataforma (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id),
  sku_externo text not null check (btrim(sku_externo) <> ''),
  produto_id uuid not null references public.produtos (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (loja_id, sku_externo)
);
create index skus_plataforma_produto_id_idx
  on public.skus_plataforma (produto_id);

create table public.custos_produto (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos (id),
  custo bigint not null check (custo >= 0),
  embalagem bigint not null default 0 check (embalagem >= 0),
  vigente_desde date not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (produto_id, vigente_desde)
);

create table public.impostos (
  id uuid primary key default gen_random_uuid(),
  aliquota_bps integer not null check (aliquota_bps >= 0 and aliquota_bps <= 10000),
  vigente_desde date not null unique,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger plataformas_atualizar_atualizado_em
  before update on public.plataformas
  for each row execute function public.atualizar_atualizado_em();
create trigger lojas_atualizar_atualizado_em
  before update on public.lojas
  for each row execute function public.atualizar_atualizado_em();
create trigger produtos_atualizar_atualizado_em
  before update on public.produtos
  for each row execute function public.atualizar_atualizado_em();
create trigger skus_plataforma_atualizar_atualizado_em
  before update on public.skus_plataforma
  for each row execute function public.atualizar_atualizado_em();
create trigger custos_produto_atualizar_atualizado_em
  before update on public.custos_produto
  for each row execute function public.atualizar_atualizado_em();
create trigger impostos_atualizar_atualizado_em
  before update on public.impostos
  for each row execute function public.atualizar_atualizado_em();

-- Custo/imposto vigente na data: maior vigente_desde ate a data (inclusive).
create function public.custo_vigente_em(p_produto_id uuid, p_data date)
returns table (custo bigint, embalagem bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.custo, c.embalagem
  from public.custos_produto c
  where c.produto_id = p_produto_id
    and c.vigente_desde <= p_data
  order by c.vigente_desde desc
  limit 1;
$$;

create function public.imposto_vigente_em(p_data date)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select i.aliquota_bps
  from public.impostos i
  where i.vigente_desde <= p_data
  order by i.vigente_desde desc
  limit 1;
$$;

alter table public.plataformas enable row level security;
alter table public.lojas enable row level security;
alter table public.produtos enable row level security;
alter table public.skus_plataforma enable row level security;
alter table public.custos_produto enable row level security;
alter table public.impostos enable row level security;

-- Catalogo: qualquer perfil ativo le; escrita so admin/gerente.
create policy plataformas_ler
  on public.plataformas for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));
create policy plataformas_escrever
  on public.plataformas for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy plataformas_atualizar
  on public.plataformas for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy plataformas_apagar
  on public.plataformas for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

create policy lojas_ler
  on public.lojas for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));
create policy lojas_escrever
  on public.lojas for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy lojas_atualizar
  on public.lojas for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy lojas_apagar
  on public.lojas for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

create policy produtos_ler
  on public.produtos for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));
create policy produtos_escrever
  on public.produtos for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy produtos_atualizar
  on public.produtos for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy produtos_apagar
  on public.produtos for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

create policy skus_ler
  on public.skus_plataforma for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));
create policy skus_escrever
  on public.skus_plataforma for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy skus_atualizar
  on public.skus_plataforma for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy skus_apagar
  on public.skus_plataforma for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

-- Custos: operador nao le (docs/01-produto.md); escrita admin/gerente.
create policy custos_ler
  on public.custos_produto for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'leitor'])));
create policy custos_escrever
  on public.custos_produto for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy custos_atualizar
  on public.custos_produto for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy custos_apagar
  on public.custos_produto for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

-- Impostos: todos leem a aliquota vigente; escrita admin/gerente.
create policy impostos_ler
  on public.impostos for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));
create policy impostos_escrever
  on public.impostos for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy impostos_atualizar
  on public.impostos for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy impostos_apagar
  on public.impostos for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));
