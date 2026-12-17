# Visual

## Ideia central
É uma ferramenta de conferência: números legíveis e origem sempre clara. O elemento marcante é o **extrato do pedido**: do valor vendido até a margem, linha a linha, como uma cascata. O resto é discreto.

## Tokens
| Nome | Hex | Uso |
|---|---|---|
| fundo | #F4F6F8 | página |
| superficie | #FFFFFF | painéis e tabelas |
| tinta | #16212E | texto |
| primaria | #2546A8 | ações e período atual |
| positivo | #0E7452 | melhora, lucro |
| negativo | #B3261E | piora, prejuízo |
| atencao | #8A5B00 | margem provisória, pendências |

Fonte: IBM Plex Sans, com `tabular-nums` em valores. Valores alinhados à direita. Cantos de 6px, bordas finas, sem sombras decorativas. Cor nunca sozinha: sempre com sinal, ícone ou texto.

## Gráficos
- Evolução: linha do período atual (cheia) e anterior (tracejada), com marcadores e valor ao passar o dedo.
- Meta: realizado acumulado contra ritmo necessário.
- Plataformas: barras horizontais.
- Extrato: cascata no detalhe do pedido.

## Navegação
Desktop: menu lateral. Mobile: barra inferior com Painel, Pedidos, Importar, Metas, Mais.

## Painel, desktop
```
Menu | Período [Este mês]  Comparar [Mês anterior]  Plataforma [Todas]
     | Dados até 16/12
     | Meta do mês  [██████████░░░░] 68%  falta R$ X  projeção R$ Y
     | Faturamento líq. | Margem R$ / % | Pedidos | Ticket médio
     | (cada um com variação e valor anterior)
     | [ Evolução atual x anterior          ] [ Por plataforma ]
     | Cancelamentos | Devoluções | Pedidos com prejuízo | Pendências
```
## Painel, mobile
Filtros em uma folha inferior; meta no topo; indicadores em 2 colunas; um gráfico por linha.

## Telas
| Tela | Conteúdo |
|---|---|
| Login, recuperar, redefinir | formulário simples, mensagens claras |
| Painel | acima |
| Pedidos | busca, filtros; tabela no desktop, lista no mobile (número, plataforma, status, valor, margem) |
| Detalhe do pedido | extrato, itens, histórico, origem de cada valor |
| Devoluções e cancelamentos | listas por status e motivo, registro da condição do produto |
| Importar | 3 passos: arquivo, prévia, confirmar; histórico |
| Produtos | custos com vigência, SKUs sem vínculo em destaque |
| Metas | por mês e plataforma |
| Relatórios | consolidado ou por plataforma, fechar mês, exportar |
| Usuários e configurações | convites, perfis, lojas, imposto |

## Estados e acessibilidade
Toda tela tem carregando, vazio (com o próximo passo: "Importe sua primeira planilha"), erro (o que houve e como resolver) e sem permissão. Alvos de toque de 44px, foco visível, contraste AA.
