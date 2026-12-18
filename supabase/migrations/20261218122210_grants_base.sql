-- Correcao pos-deploy: no projeto hospedado, as migrations aplicadas
-- via CLI (dono supabase_admin) nao receberam os default privileges
-- do papel postgres, entao authenticated nao tinha GRANT nas tabelas
-- e views (42501 permission denied mesmo com RLS correta). Concede
-- explicitamente; a RLS continua sendo a barreira por papel.
-- (Nos testes em Postgres temporario os grants eram manuais, o que
-- mascarou a falta ate o ambiente real.)

grant select, insert, update, delete
  on public.perfis_usuario, public.auditoria,
     public.plataformas, public.lojas, public.produtos,
     public.skus_plataforma, public.custos_produto, public.impostos,
     public.pedidos, public.itens_pedido, public.lancamentos,
     public.importacoes, public.importacao_linhas, public.pendencias,
     public.devolucoes, public.cancelamentos, public.metas,
     public.fechamentos
  to authenticated, service_role;

grant select
  on public.v_pedido_margem, public.v_itens_pedido_operador,
     public.v_metas_operador
  to authenticated, service_role;

-- Leitura para anon como nos defaults do Supabase: sem policy para
-- anon, a RLS devolve zero linhas (sem acesso) em vez de erro 42501.
grant select
  on public.perfis_usuario, public.auditoria,
     public.plataformas, public.lojas, public.produtos,
     public.skus_plataforma, public.custos_produto, public.impostos,
     public.pedidos, public.itens_pedido, public.lancamentos,
     public.importacoes, public.importacao_linhas, public.pendencias,
     public.devolucoes, public.cancelamentos, public.metas,
     public.fechamentos,
     public.v_pedido_margem, public.v_itens_pedido_operador,
     public.v_metas_operador
  to anon;
