-- T3.2: motor de importacao — previa, confirmar idempotente, atualizar,
-- desfazer pelo snapshot e regressao de status. Transacao com rollback.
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
    '77777777-7777-4777-8777-777777777777', 'authenticated', 'authenticated',
    'operador2@exemplo.com', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Operador Dois","papel":"operador"}'::jsonb, now(), now()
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
  'b2222222-2222-4222-8222-222222222222', 'ML-CANECA',
  'c3333333-3333-4333-8333-333333333333'
);

insert into public.custos_produto (produto_id, custo, embalagem, vigente_desde)
values ('c3333333-3333-4333-8333-333333333333', 3500, 200, '2026-01-01');

insert into public.impostos (aliquota_bps, vigente_desde)
values (600, '2026-01-01');

do $$
declare
  v_loja uuid := 'b2222222-2222-4222-8222-222222222222';
  v_produto uuid := 'c3333333-3333-4333-8333-333333333333';
  v_hash text := repeat('a', 64);
  v_linha1 jsonb;
  v_linha_preco jsonb;
  v_linha_regresso jsonb;
  v_linha_nova jsonb;
  v_imp uuid;
  v_res jsonb;
  v_valor bigint;
  v_texto text;
  falhou boolean;
begin
  v_linha1 := jsonb_build_object(
    'numero', 2,
    'pedido', jsonb_build_object(
      'numero_externo', 'EX100',
      'data_venda', '2026-12-01T10:00:00-03:00',
      'status', 'entregue',
      'imposto_bps', null,
      'qualidade', null
    ),
    'itens', jsonb_build_array(jsonb_build_object(
      'chave_item', 'ML1',
      'produto_id', v_produto,
      'sku_externo', 'ML-CANECA',
      'quantidade', 1,
      'preco_unit', 10000,
      'custo_unit', null,
      'embalagem_unit', null
    )),
    'lancamentos', jsonb_build_array(
      jsonb_build_object(
        'tipo', 'venda', 'valor', 10000, 'data', '2026-12-01',
        'origem', 'teste_vendas', 'chave_origem', 'v1'
      ),
      jsonb_build_object(
        'tipo', 'comissao', 'valor', -1400, 'data', '2026-12-01',
        'origem', 'teste_vendas', 'chave_origem', 'c1'
      )
    )
  );

  -- 1) Previa de pedido novo.
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'teste.xlsx', jsonb_build_array(v_linha1));
  v_imp := (v_res ->> 'importacao_id')::uuid;
  if (v_res -> 'contagens' ->> 'novos')::integer <> 1 then
    raise exception 'previa 1 deveria ter 1 novo: %', v_res;
  end if;

  -- 2) Confirmar preenche custo (vigencia) e imposto (vigencia).
  v_res := public.confirmar_importacao(v_imp);
  if (v_res ->> 'aplicados')::integer <> 1 then
    raise exception 'confirmacao 1 deveria aplicar 1 linha';
  end if;

  select preco_unit, custo_unit, embalagem_unit into v_valor, v_valor, v_valor
  from public.itens_pedido limit 1;
  select custo_unit into v_valor from public.itens_pedido limit 1;
  if v_valor <> 3500 then
    raise exception 'custo snapshot deveria vir da vigencia (3500), veio %', v_valor;
  end if;
  select embalagem_unit into v_valor from public.itens_pedido limit 1;
  if v_valor <> 200 then
    raise exception 'embalagem snapshot deveria vir da vigencia (200), veio %', v_valor;
  end if;
  select imposto_bps into v_valor from public.pedidos limit 1;
  if v_valor <> 600 then
    raise exception 'imposto_bps deveria vir da vigencia (600), veio %', v_valor;
  end if;
  if (select count(*) from public.lancamentos
        where importacao_id = v_imp) <> 2 then
    raise exception 'lancamentos deveriam guardar a importacao';
  end if;

  -- 3) Reconfirmar a mesma importacao falha (status nao e mais previa).
  falhou := false;
  begin
    perform public.confirmar_importacao(v_imp);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'reconfirmar importacao aplicada deveria falhar';
  end if;

  -- 4) Importar a mesma linha de novo: previa igual, nada duplica.
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'teste.xlsx', jsonb_build_array(v_linha1));
  v_imp := (v_res ->> 'importacao_id')::uuid;
  if (v_res -> 'contagens' ->> 'iguais')::integer <> 1 then
    raise exception 'segunda importacao igual deveria ser igual: %', v_res;
  end if;
  perform public.confirmar_importacao(v_imp);
  if (select count(*) from public.pedidos) <> 1
    or (select count(*) from public.itens_pedido) <> 1
    or (select count(*) from public.lancamentos) <> 2 then
    raise exception 'importar duas vezes duplicou linhas';
  end if;

  -- 5) Linha alterada: previa atualizado e confirmacao aplica o preco.
  v_linha_preco := jsonb_set(v_linha1, '{itens,0,preco_unit}', '11000');
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'teste.xlsx', jsonb_build_array(v_linha_preco));
  v_imp := (v_res ->> 'importacao_id')::uuid;
  if (v_res -> 'contagens' ->> 'atualizados')::integer <> 1 then
    raise exception 'preco alterado deveria ser atualizado: %', v_res;
  end if;
  perform public.confirmar_importacao(v_imp);
  select preco_unit into v_valor from public.itens_pedido limit 1;
  if v_valor <> 11000 then
    raise exception 'preco atualizado nao foi aplicado: %', v_valor;
  end if;

  -- A margem da view acompanha o preco novo: lancamento de venda segue
  -- 10000 (so o preco do item mudou), imposto sobre o bruto novo (660).
  select margem into v_valor from public.v_pedido_margem
  where numero_externo = 'EX100';
  if not found then
    raise exception 'EX100 sem linha na v_pedido_margem';
  end if;
  if v_valor <> 4240 then
    raise exception 'margem apos atualizar o preco deveria ser 4240, veio %', v_valor;
  end if;

  -- 6) Status que regride vira erro na previa.
  v_linha_regresso := jsonb_set(v_linha_preco, '{pedido,status}', '"pago"');
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'teste.xlsx', jsonb_build_array(v_linha_regresso));
  if (v_res -> 'contagens' ->> 'erros')::integer <> 1 then
    raise exception 'status regredindo deveria ser erro na previa: %', v_res;
  end if;
  select erro into v_texto from public.importacao_linhas
  where importacao_id = (v_res ->> 'importacao_id')::uuid;
  if v_texto not like '%regride%' then
    raise exception 'erro de regressao sem mensagem clara: %', v_texto;
  end if;

  -- 7) Desfazer a atualizacao restaura o preco anterior.
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'teste.xlsx', jsonb_build_array(v_linha_preco));
  -- (recria id da importacao do passo 5 nao e possivel aqui; usa a nova,
  --  cuja confirmacao e 'igual' — em vez disso, desfaz a do passo 5 via id:)
  select id into v_imp from public.importacoes
  where id <> (v_res ->> 'importacao_id')::uuid
    and status = 'confirmada'
    and contagens ->> 'atualizados' = '1'
  order by criado_em desc
  limit 1;
  if v_imp is null then
    raise exception 'importacao do passo 5 nao encontrada';
  end if;
  perform public.desfazer_importacao(v_imp);
  select preco_unit into v_valor from public.itens_pedido limit 1;
  if v_valor <> 10000 then
    raise exception 'desfazer deveria restaurar o preco 10000, veio %', v_valor;
  end if;
  if (select status from public.importacoes where id = v_imp) <> 'desfeita' then
    raise exception 'importacao desfeita deveria ficar com status desfeita';
  end if;

  -- 8) Desfazer importacao de pedido novo apaga o pedido.
  v_linha_nova := jsonb_set(
    v_linha1, '{pedido,numero_externo}', '"EX200"');
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'teste.xlsx', jsonb_build_array(v_linha_nova));
  v_imp := (v_res ->> 'importacao_id')::uuid;
  perform public.confirmar_importacao(v_imp);
  if (select count(*) from public.pedidos where numero_externo = 'EX200') <> 1 then
    raise exception 'pedido EX200 deveria existir apos confirmar';
  end if;
  perform public.desfazer_importacao(v_imp);
  if (select count(*) from public.pedidos where numero_externo = 'EX200') <> 0 then
    raise exception 'desfazer deveria apagar o pedido novo';
  end if;

  -- 9) Leitor nao cria previa.
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}',
    true
  );
  falhou := false;
  begin
    perform public.criar_previsualizacao(
      v_loja, 'vendas', v_hash, 'teste.xlsx', jsonb_build_array(v_linha1));
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'leitor conseguiu criar previa de importacao';
  end if;
  execute 'reset role';

  -- 10) Outro operador nao confirma a previa; admin confirma.
  perform set_config('request.jwt.claims', '', true);
  v_res := public.criar_previsualizacao(
    v_loja, 'vendas', v_hash, 'teste.xlsx', jsonb_build_array(v_linha_nova));
  v_imp := (v_res ->> 'importacao_id')::uuid;

  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    '{"sub":"77777777-7777-4777-8777-777777777777","role":"authenticated"}',
    true
  );
  falhou := false;
  begin
    perform public.confirmar_importacao(v_imp);
  exception when others then
    falhou := true;
  end;
  if not falhou then
    raise exception 'outro operador confirmou importacao alheia';
  end if;

  perform set_config(
    'request.jwt.claims',
    '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
    true
  );
  perform public.confirmar_importacao(v_imp);
  execute 'reset role';

  if (select count(*) from public.pedidos where numero_externo = 'EX200') <> 1 then
    raise exception 'admin deveria conseguir confirmar a previa';
  end if;
end $$;

rollback;
