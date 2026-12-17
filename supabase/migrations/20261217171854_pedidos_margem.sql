-- T3.1: pedidos, itens, lancamentos e v_pedido_margem (docs/01-produto.md
-- e docs/03-dados.md). Dinheiro em centavos (bigint), aliquota em bps.
-- A margem mora so nesta view; telas e funcoes leem dela.
-- Lancamentos gravados pelo importador (T3.2) via funcao security definer
-- propria; por isso escrita direta pela API e so de admin/gerente aqui.
-- A FK de importacao_id para importacoes entra na migration da T3.2.

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id),
  numero_externo text not null check (btrim(numero_externo) <> ''),
  data_venda timestamptz not null,
  status text not null default 'pendente' check (
    status in (
      'pendente', 'pago', 'enviado', 'entregue', 'cancelado',
      'devolucao_aberta', 'devolvido_parcial', 'devolvido'
    )
  ),
  imposto_bps integer not null check (imposto_bps >= 0 and imposto_bps <= 10000),
  -- qualidade: docs/03-dados.md lista o campo sem definir valores;
  -- fica texto livre ate o importador (T3.2) fixar a classificacao.
  qualidade text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (loja_id, numero_externo)
);
create index pedidos_loja_data_idx
  on public.pedidos (loja_id, data_venda desc);

create table public.itens_pedido (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  chave_item text not null check (btrim(chave_item) <> ''),
  produto_id uuid references public.produtos (id),
  sku_externo text not null check (btrim(sku_externo) <> ''),
  quantidade integer not null check (quantidade > 0),
  preco_unit bigint not null check (preco_unit >= 0),
  custo_unit bigint check (custo_unit is null or custo_unit >= 0),
  embalagem_unit bigint check (embalagem_unit is null or embalagem_unit >= 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (pedido_id, chave_item)
);

create table public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  tipo text not null check (
    tipo in (
      'venda', 'frete_comprador', 'subsidio_plataforma',
      'comissao', 'taxa_fixa', 'frete_vendedor', 'desconto_vendedor',
      'anuncio', 'reembolso', 'frete_devolucao', 'multa',
      'estorno_taxa', 'ajuste'
    )
  ),
  valor bigint not null,
  data date not null,
  origem text not null check (btrim(origem) <> ''),
  chave_origem text not null check (btrim(chave_origem) <> ''),
  importacao_id uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (pedido_id, tipo, origem, chave_origem),
  check (
    (tipo in ('venda', 'frete_comprador', 'subsidio_plataforma', 'estorno_taxa')
      and valor >= 0)
    or (tipo in (
      'comissao', 'taxa_fixa', 'frete_vendedor', 'desconto_vendedor',
      'anuncio', 'reembolso', 'frete_devolucao', 'multa'
    ) and valor <= 0)
    or tipo = 'ajuste'
  )
);

create trigger pedidos_atualizar_atualizado_em
  before update on public.pedidos
  for each row execute function public.atualizar_atualizado_em();
create trigger itens_pedido_atualizar_atualizado_em
  before update on public.itens_pedido
  for each row execute function public.atualizar_atualizado_em();
create trigger lancamentos_atualizar_atualizado_em
  before update on public.lancamentos
  for each row execute function public.atualizar_atualizado_em();

alter table public.pedidos enable row level security;
alter table public.itens_pedido enable row level security;
alter table public.lancamentos enable row level security;

create policy pedidos_ler
  on public.pedidos for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));
create policy pedidos_escrever
  on public.pedidos for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy pedidos_atualizar
  on public.pedidos for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy pedidos_apagar
  on public.pedidos for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

-- Itens expoem custo/embalagem snapshot: operador nao le a tabela
-- (leitura dele e pela v_itens_pedido_operador, sem as colunas de custo).
create policy itens_ler
  on public.itens_pedido for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'leitor'])));
create policy itens_escrever
  on public.itens_pedido for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy itens_atualizar
  on public.itens_pedido for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy itens_apagar
  on public.itens_pedido for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

create policy lancamentos_ler
  on public.lancamentos for select to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente', 'operador', 'leitor'])));
create policy lancamentos_escrever
  on public.lancamentos for insert to authenticated
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy lancamentos_atualizar
  on public.lancamentos for update to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])))
  with check ((select public.perfil_tem_papel(array['admin', 'gerente'])));
create policy lancamentos_apagar
  on public.lancamentos for delete to authenticated
  using ((select public.perfil_tem_papel(array['admin', 'gerente'])));

-- Leitura operacional do operador: itens sem custo/embalagem.
-- View comum (dono postgres) enxerga a tabela; o filtro por papel
-- dentro da view e o que separa o operador das colunas de custo.
create view public.v_itens_pedido_operador as
select
  id, pedido_id, chave_item, produto_id, sku_externo,
  quantidade, preco_unit, criado_em, atualizado_em
from public.itens_pedido
where (select public.papel_atual()) = 'operador';

-- Uma linha por pedido, somente para papeis que veem custo/margem:
-- o filtro na view e a segunda barreira alem da RLS dos itens.
-- Imposto e sobre o faturamento bruto,
-- arredondado ao centavo mais proximo; em cancelado/devolvido o
-- imposto e estornado (docs/01-produto.md) e vale zero.
-- devolvido_parcial mantem o imposto cheio ate a T4.1 modelar a devolucao.
create view public.v_pedido_margem
with (security_invoker = true) as
with itens_agg as (
  select
    pedido_id,
    coalesce(sum(preco_unit * quantidade), 0)::bigint as faturamento_bruto,
    coalesce(
      sum(custo_unit * quantidade) filter (where custo_unit is not null), 0
    )::bigint as custo_total,
    coalesce(
      sum(embalagem_unit * quantidade) filter (where embalagem_unit is not null), 0
    )::bigint as embalagem_total,
    bool_or(custo_unit is null) as margem_provisoria
  from public.itens_pedido
  group by pedido_id
),
lanc_agg as (
  select
    pedido_id,
    coalesce(sum(valor), 0)::bigint as soma_lancamentos
  from public.lancamentos
  group by pedido_id
),
base as (
  select
    p.id as pedido_id,
    p.loja_id,
    p.numero_externo,
    p.data_venda,
    p.status,
    p.imposto_bps,
    coalesce(i.faturamento_bruto, 0) as faturamento_bruto,
    coalesce(l.soma_lancamentos, 0) as soma_lancamentos,
    coalesce(i.custo_total, 0) as custo_total,
    coalesce(i.embalagem_total, 0) as embalagem_total,
    coalesce(i.margem_provisoria, false) as margem_provisoria,
    case
      when p.status in ('cancelado', 'devolvido') then 0::bigint
      else ((coalesce(i.faturamento_bruto, 0) * p.imposto_bps + 5000) / 10000)::bigint
    end as imposto_valor
  from public.pedidos p
  left join itens_agg i on i.pedido_id = p.id
  left join lanc_agg l on l.pedido_id = p.id
  where (select public.papel_atual()) in ('admin', 'gerente', 'leitor')
),
resultado as (
  select
    *,
    soma_lancamentos - custo_total - embalagem_total - imposto_valor as margem
  from base
)
select
  pedido_id,
  loja_id,
  numero_externo,
  data_venda,
  status,
  imposto_bps,
  faturamento_bruto,
  soma_lancamentos,
  custo_total,
  embalagem_total,
  imposto_valor,
  margem,
  case
    when faturamento_bruto = 0 then null
    else round(margem::numeric * 10000 / faturamento_bruto)::integer
  end as margem_pct_bps,
  margem_provisoria
from resultado;
