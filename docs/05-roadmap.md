# Roadmap

Cada tarefa só termina com o "pronto quando" cumprido e o encerramento do AGENTS.md.

| ID | Tarefa | Pronto quando |
|---|---|---|
| T0.1 | Criar projeto, lint, TS strict, testes, `pnpm verify`, CI | verify passa em projeto limpo; versões fixadas |
| T0.2 | Supabase local, primeira migration, tipos gerados | banco sobe do zero com um comando |
| T0.3 | Tokens visuais e layout (menu e barra inferior) | navegação em 375px e 1280px |
| T1.1 | Login, recuperação e redefinição de senha | fluxo completo testado |
| T1.2 | Convites, perfis, RLS | testes provam o que cada perfil não acessa |
| T2.1 | Lojas, produtos, SKUs, custos e impostos | vigência de custo testada |
| T3.1 | Pedidos, itens, lançamentos, `v_pedido_margem` | 4 exemplos do 01-produto passam |
| T3.2 | Motor de importação e primeiro adaptador | importar duas vezes não duplica; prévia e desfazer funcionam |
| T3.3 | Pendências (SKU sem vínculo, sem custo, conflito) | resolver atualiza a margem |
| T3.4 | Lista e detalhe do pedido com extrato | soma do extrato bate com a lista |
| T4.1 | Devoluções e cancelamentos | status e margem corretos nos casos parciais |
| T5.1 | `domain/periodos` | testes: mês de 28/31 dias, virada de ano, período em andamento |
| T5.2 | Painel, comparações e gráficos | números iguais aos da lista de pedidos |
| T6.1 | Metas e projeção | cálculo testado |
| T7.1 | Relatórios, fechamento, PDF e XLSX | total = soma das plataformas |
| T8.1 | Demais adaptadores (uma tarefa por plataforma e relatório) | fixture real passa e totais conferem com o painel da plataforma |
| T9.1 | Desempenho com 100 mil pedidos de teste | metas do 02 atingidas |
| T9.2 | Produção, SMTP, backup e restauração | restauração ensaiada |

Marco de uso real: após T5.2, rodar um mês em paralelo com suas planilhas e conferir pedido a pedido por amostragem.

## Prompts para o OpenCode
Planejar:
> Leia STATUS.md e a tarefa T_._ do roadmap. Sem alterar arquivos, liste o plano, os arquivos que vai tocar e as dúvidas.

Executar:
> Execute o plano aprovado da T_._. Siga o AGENTS.md e encerre como ele manda.

Revisar (de preferência com outro modelo):
> Revise o último commit contra AGENTS.md, docs/ e o "pronto quando" da T_._. Aponte violações e riscos. Não altere código.
