# Modelo de dados

`id uuid`, `criado_em` e `atualizado_em` em todas. Valores em centavos.

| Tabela | Campos principais |
|---|---|
| perfis_usuario | id (= auth.users), nome, papel, ativo |
| plataformas | nome, slug |
| lojas | plataforma_id, nome, ativa |
| produtos | sku_interno (único), nome, ativo |
| skus_plataforma | loja_id, sku_externo, produto_id |
| custos_produto | produto_id, custo, embalagem, vigente_desde |
| impostos | aliquota_bps, vigente_desde |
| pedidos | loja_id, numero_externo, data_venda (timestamptz), status, imposto_bps, qualidade |
| itens_pedido | pedido_id, chave_item, produto_id?, sku_externo, quantidade, preco_unit, custo_unit?, embalagem_unit? |
| lancamentos | pedido_id, tipo, valor (com sinal), data, origem, chave_origem, importacao_id? |
| devolucoes | pedido_id, item_id, quantidade, data_abertura, data_conclusao?, motivo, condicao |
| cancelamentos | pedido_id, data, motivo, responsavel |
| importacoes | loja_id, relatorio, arquivo_hash, status, contagens, usuario_id |
| importacao_linhas | importacao_id, numero, dados_canonicos (jsonb), resultado, erro, anterior (jsonb) |
| pendencias | tipo, pedido_id?, detalhe, resolvida_em |
| metas | mes (date), plataforma_id?, faturamento, margem? |
| fechamentos | mes, plataforma_id?, foto (jsonb), fechado_por |
| auditoria | usuario_id, acao, entidade, antes, depois |

## Unicidade
- pedidos: (loja_id, numero_externo)
- itens_pedido: (pedido_id, chave_item)
- lancamentos: (pedido_id, tipo, origem, chave_origem)
- skus_plataforma: (loja_id, sku_externo)
- metas e fechamentos: (mes, plataforma_id), tratando nulo como valor

## Leituras
- `v_pedido_margem`: única fonte do cálculo por pedido.
- `resumo_periodo(inicio, fim, lojas[])`, `serie_periodo(inicio, fim, granularidade, lojas[])`, `ranking_produtos(...)`.

Views com `security_invoker` para respeitar RLS. O Operador não lê custos nem margem: separar em views/funções próprias e testar isso em `supabase/tests`.
