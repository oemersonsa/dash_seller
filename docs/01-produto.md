# Produto e regras de negócio

## Objetivo
Saber, pedido a pedido, quanto sobrou de cada venda e se o período foi melhor ou pior que o anterior.

## Escopo da versão 1
Importação de planilhas, pedidos, devoluções, cancelamentos, custos de produtos, margem, painel com comparações, metas mensais, relatórios mensais, usuários e perfis.

Fora da v1: integração por API, estoque, emissão fiscal, financeiro completo, app nativo.

## Perfis
Cada pessoa tem login e senha próprios; o perfil define o que ela pode fazer.

| Ação | Admin | Gerente | Operador | Leitor |
|---|---|---|---|---|
| Ver painel e relatórios | sim | sim | sim | sim |
| Ver custo e margem | sim | sim | não | sim |
| Importar planilhas, tratar pendências | sim | sim | sim | não |
| Editar custos, impostos e metas | sim | sim | não | não |
| Fechar ou reabrir mês | sim | sim | não | não |
| Desfazer importação | sim | sim | não | não |
| Gerir usuários | sim | não | não | não |

Restrição de custo e margem é aplicada no banco, não só escondida na tela.

## Acesso
Login por e-mail e senha, recuperação por e-mail, cadastro só por convite do Admin, usuário pode ser desativado.

## Status do pedido
pendente, pago, enviado, entregue, cancelado, devolucao_aberta, devolvido_parcial, devolvido.
Uma importação nunca faz o status regredir (ex.: entregue não volta a pago); o conflito vira pendência.

- Cancelado: desfeito antes de o comprador receber. Receita zero; só contam custos realmente cobrados.
- Devolvido: o produto saiu e voltou. Registrar motivo, valor reembolsado, taxas estornadas, frete de retorno e condição do produto (revendável ou perda).

## Margem de contribuição por pedido
margem = soma dos lançamentos (com sinal) − custo do produto − embalagem − imposto
margem % = margem / faturamento bruto

Lançamentos: venda, frete_comprador, subsidio_plataforma (+); comissao, taxa_fixa, frete_vendedor, desconto_vendedor, anuncio, reembolso, frete_devolucao, multa (−); estorno_taxa, ajuste (±).

- O custo do produto é o vigente na data da venda e fica gravado no item. Mudar o custo depois não altera o passado sem ação explícita "recalcular".
- Devolução com produto revendável zera o custo do produto; com perda, mantém.
- Imposto: alíquota por vigência sobre a venda; estornado na devolução e no cancelamento (confirmar com o contador).
- Pedido sem custo cadastrado ou sem relatório financeiro fica com margem "provisória" e é sinalizado. Nunca tratar custo ausente como zero em silêncio.

## Exemplos obrigatórios (viram testes)
Valores ilustrativos, não são taxas reais de nenhuma plataforma.

| Caso | Contas (R$) | Margem |
|---|---|---|
| Venda normal | 100 − 14 comissão − 4 taxa − 12 frete − 35 custo − 2 embalagem − 6 imposto | 27,00 (27%) |
| Devolvida, revendável | 100 − 14 − 4 − 12 − 100 reembolso + 14 + 4 estornos − 12 retorno − 2 embalagem | −26,00 |
| Devolvida, perda | caso anterior − 35 custo | −61,00 |
| Cancelada sem cobrança | nada | 0,00 |

## Indicadores
- Faturamento bruto: itens vendidos, sem frete, incluindo pedidos depois cancelados ou devolvidos.
- Faturamento líquido: bruto − cancelamentos − reembolsos − descontos do vendedor.
- Margem R$ e %, pedidos (sem cancelados), unidades, ticket médio (líquido / pedidos).
- Taxa de cancelamento e de devolução: pedidos do período afetados / total de pedidos do período.

## Datas
Vendas, cancelamentos, devoluções e margem contam na data da venda. O relatório de devoluções também mostra pela data do evento. Como uma devolução altera meses passados, "fechar mês" guarda uma foto dos números; o relatório fechado mostra a foto e avisa se houve mudança depois.

## Períodos e comparação
- Dia, semana, mês, ano e personalizado.
- Compara com o período anterior de mesma duração; opção de mesmo período do ano anterior.
- Período em andamento compara só os dias equivalentes (1 a 17 deste mês com 1 a 17 do anterior; limitar ao fim do mês menor).
- Como os dados vêm de planilhas, mostrar "dados até dd/mm" por plataforma. A comparação corta na última data coberta por todas as plataformas filtradas.
- Base zero mostra "sem base", nunca infinito. Variação de margem % em pontos percentuais.
- Alta em cancelamento e devolução é ruim: cor e ícone refletem isso.

## Metas
Mensal, total e opcional por plataforma, sobre faturamento líquido (opcional: meta de margem). Mostra realizado, % atingido, quanto falta, necessário por dia e projeção (realizado / dias cobertos × dias do mês).

## Relatório mensal
Consolidado e um por plataforma: indicadores, comparação com mês anterior e ano anterior, meta, evolução diária, 10 produtos por faturamento e por margem, pedidos com margem negativa, devoluções e cancelamentos por motivo. Saídas: tela, PDF (impressão do navegador) e XLSX.
