# Decisões

Formato para novas: número, data, decisão, motivo, consequência.

|Nº|Decisão|Motivo|
|-|-|-|
|D1|Monólito Next.js + Supabase|menos peças; login e recuperação de senha prontos|
|D2|Margem calculada a partir de lançamentos|cada plataforma cobra de um jeito; o extrato fica auditável|
|D3|Uma empresa, várias lojas|simplicidade na v1|
|D4|Não guardar arquivo original nem dados de compradores|LGPD|
|D5|Regras de período em um só lugar, margem só no SQL|evita que modelos diferentes criem contas diferentes|

## Perguntas abertas (dono)

1. Quais plataformas, em ordem de volume? Quantas lojas em cada? R. Mercado Livre (2 CNPJ's), Shopee (2 CNPJ's), Shein, Magalu, NuvemShop e TikTok Shop.
2. Quantos pedidos por mês? R. \~400.
3. Qual o regime de imposto e como o contador trata devoluções? R. Simples nacional, alíquota de 10%. as devoluções são abatidas por meio de notas de entrada.
4. A meta é sobre faturamento líquido mesmo? R. Sim, meta sobre faturamento líquido (após devoluções e cancelamentos). 
5. Vai haver mais de uma empresa (CNPJ) separada? R. Sim. 
6. Há kits (um SKU que consome vários produtos)? Se sim, incluir antes da T2.1. | R. Sim, pois tem variações de cores e tamanhos, cada uma gerando uma SKU dentro da SKU principal. 

## Hospedagem

* Vercel Hobby é restrito a uso pessoal e não comercial: produção exige o plano Pro ou outro host.
* Supabase Free pausa projetos com pouca atividade por uma semana: produção deve usar plano pago.

