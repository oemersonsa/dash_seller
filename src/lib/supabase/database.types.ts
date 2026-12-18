
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "auditoria": {
                  Row: {
                    "acao": string,"antes": Json | null,"atualizado_em": string,"criado_em": string,"depois": Json | null,"entidade": string,"id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acao": string,"antes"?: Json | null,"atualizado_em"?: string,"criado_em"?: string,"depois"?: Json | null,"entidade": string,"id"?: string,"usuario_id": string
                  }
                  Update: {
                    "acao"?: string,"antes"?: Json | null,"atualizado_em"?: string,"criado_em"?: string,"depois"?: Json | null,"entidade"?: string,"id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cancelamentos": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"data": string,"id": string,"motivo": string,"pedido_id": string,"responsavel": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"data": string,"id"?: string,"motivo": string,"pedido_id": string,"responsavel"?: string | null
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"data"?: string,"id"?: string,"motivo"?: string,"pedido_id"?: string,"responsavel"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cancelamentos_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: true
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cancelamentos_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: true
      referencedRelation: "v_pedido_margem"
      referencedColumns: ["pedido_id"]
    },{
      foreignKeyName: "cancelamentos_responsavel_fkey"
      columns: ["responsavel"]
isOneToOne: false
      referencedRelation: "perfis_usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"custos_produto": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"custo": number,"embalagem": number,"id": string,"produto_id": string,"vigente_desde": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"custo": number,"embalagem"?: number,"id"?: string,"produto_id": string,"vigente_desde": string
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"custo"?: number,"embalagem"?: number,"id"?: string,"produto_id"?: string,"vigente_desde"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "custos_produto_produto_id_fkey"
      columns: ["produto_id"]
isOneToOne: false
      referencedRelation: "produtos"
      referencedColumns: ["id"]
    }
                  ]
                },"devolucoes": {
                  Row: {
                    "atualizado_em": string,"condicao": string | null,"criado_em": string,"data_abertura": string,"data_conclusao": string | null,"id": string,"item_id": string,"motivo": string,"pedido_id": string,"quantidade": number
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"condicao"?: string | null,"criado_em"?: string,"data_abertura": string,"data_conclusao"?: string | null,"id"?: string,"item_id": string,"motivo": string,"pedido_id": string,"quantidade": number
                  }
                  Update: {
                    "atualizado_em"?: string,"condicao"?: string | null,"criado_em"?: string,"data_abertura"?: string,"data_conclusao"?: string | null,"id"?: string,"item_id"?: string,"motivo"?: string,"pedido_id"?: string,"quantidade"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "devolucoes_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "itens_pedido"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devolucoes_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "v_itens_pedido_operador"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devolucoes_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devolucoes_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "v_pedido_margem"
      referencedColumns: ["pedido_id"]
    }
                  ]
                },"fechamentos": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"fechado_por": string | null,"foto": NonNullable<Json>,"id": string,"mes": string,"plataforma_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"fechado_por"?: string | null,"foto": NonNullable<Json>,"id"?: string,"mes": string,"plataforma_id"?: string | null
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"fechado_por"?: string | null,"foto"?: NonNullable<Json>,"id"?: string,"mes"?: string,"plataforma_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fechamentos_fechado_por_fkey"
      columns: ["fechado_por"]
isOneToOne: false
      referencedRelation: "perfis_usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fechamentos_plataforma_id_fkey"
      columns: ["plataforma_id"]
isOneToOne: false
      referencedRelation: "plataformas"
      referencedColumns: ["id"]
    }
                  ]
                },"importacao_linhas": {
                  Row: {
                    "anterior": Json | null,"atualizado_em": string,"criado_em": string,"dados_canonicos": NonNullable<Json>,"erro": string | null,"id": string,"importacao_id": string,"numero": number,"pedido_id": string | null,"resultado": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anterior"?: Json | null,"atualizado_em"?: string,"criado_em"?: string,"dados_canonicos": NonNullable<Json>,"erro"?: string | null,"id"?: string,"importacao_id": string,"numero": number,"pedido_id"?: string | null,"resultado": string
                  }
                  Update: {
                    "anterior"?: Json | null,"atualizado_em"?: string,"criado_em"?: string,"dados_canonicos"?: NonNullable<Json>,"erro"?: string | null,"id"?: string,"importacao_id"?: string,"numero"?: number,"pedido_id"?: string | null,"resultado"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "importacao_linhas_importacao_id_fkey"
      columns: ["importacao_id"]
isOneToOne: false
      referencedRelation: "importacoes"
      referencedColumns: ["id"]
    }
                  ]
                },"importacoes": {
                  Row: {
                    "aplicado_em": string | null,"arquivo_hash": string,"atualizado_em": string,"contagens": NonNullable<Json>,"criado_em": string,"id": string,"loja_id": string,"nome_arquivo": string,"relatorio": string,"status": string,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aplicado_em"?: string | null,"arquivo_hash": string,"atualizado_em"?: string,"contagens"?: NonNullable<Json>,"criado_em"?: string,"id"?: string,"loja_id": string,"nome_arquivo"?: string,"relatorio": string,"status"?: string,"usuario_id"?: string | null
                  }
                  Update: {
                    "aplicado_em"?: string | null,"arquivo_hash"?: string,"atualizado_em"?: string,"contagens"?: NonNullable<Json>,"criado_em"?: string,"id"?: string,"loja_id"?: string,"nome_arquivo"?: string,"relatorio"?: string,"status"?: string,"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "importacoes_loja_id_fkey"
      columns: ["loja_id"]
isOneToOne: false
      referencedRelation: "lojas"
      referencedColumns: ["id"]
    }
                  ]
                },"impostos": {
                  Row: {
                    "aliquota_bps": number,"atualizado_em": string,"criado_em": string,"id": string,"vigente_desde": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliquota_bps": number,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"vigente_desde": string
                  }
                  Update: {
                    "aliquota_bps"?: number,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"vigente_desde"?: string
                  }
                  Relationships: [
                    
                  ]
                },"itens_pedido": {
                  Row: {
                    "atualizado_em": string,"chave_item": string,"criado_em": string,"custo_unit": number | null,"embalagem_unit": number | null,"id": string,"pedido_id": string,"preco_unit": number,"produto_id": string | null,"quantidade": number,"sku_externo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"chave_item": string,"criado_em"?: string,"custo_unit"?: number | null,"embalagem_unit"?: number | null,"id"?: string,"pedido_id": string,"preco_unit": number,"produto_id"?: string | null,"quantidade": number,"sku_externo": string
                  }
                  Update: {
                    "atualizado_em"?: string,"chave_item"?: string,"criado_em"?: string,"custo_unit"?: number | null,"embalagem_unit"?: number | null,"id"?: string,"pedido_id"?: string,"preco_unit"?: number,"produto_id"?: string | null,"quantidade"?: number,"sku_externo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "itens_pedido_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "itens_pedido_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "v_pedido_margem"
      referencedColumns: ["pedido_id"]
    },{
      foreignKeyName: "itens_pedido_produto_id_fkey"
      columns: ["produto_id"]
isOneToOne: false
      referencedRelation: "produtos"
      referencedColumns: ["id"]
    }
                  ]
                },"lancamentos": {
                  Row: {
                    "atualizado_em": string,"chave_origem": string,"criado_em": string,"data": string,"id": string,"importacao_id": string | null,"origem": string,"pedido_id": string,"tipo": string,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"chave_origem": string,"criado_em"?: string,"data": string,"id"?: string,"importacao_id"?: string | null,"origem": string,"pedido_id": string,"tipo": string,"valor": number
                  }
                  Update: {
                    "atualizado_em"?: string,"chave_origem"?: string,"criado_em"?: string,"data"?: string,"id"?: string,"importacao_id"?: string | null,"origem"?: string,"pedido_id"?: string,"tipo"?: string,"valor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lancamentos_importacao_fk"
      columns: ["importacao_id"]
isOneToOne: false
      referencedRelation: "importacoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "v_pedido_margem"
      referencedColumns: ["pedido_id"]
    }
                  ]
                },"lojas": {
                  Row: {
                    "ativa": boolean,"atualizado_em": string,"criado_em": string,"id": string,"nome": string,"plataforma_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ativa"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome": string,"plataforma_id": string
                  }
                  Update: {
                    "ativa"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome"?: string,"plataforma_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lojas_plataforma_id_fkey"
      columns: ["plataforma_id"]
isOneToOne: false
      referencedRelation: "plataformas"
      referencedColumns: ["id"]
    }
                  ]
                },"metas": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"faturamento": number,"id": string,"margem": number | null,"mes": string,"plataforma_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"faturamento": number,"id"?: string,"margem"?: number | null,"mes": string,"plataforma_id"?: string | null
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"faturamento"?: number,"id"?: string,"margem"?: number | null,"mes"?: string,"plataforma_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "metas_plataforma_id_fkey"
      columns: ["plataforma_id"]
isOneToOne: false
      referencedRelation: "plataformas"
      referencedColumns: ["id"]
    }
                  ]
                },"pedidos": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"data_venda": string,"id": string,"imposto_bps": number,"loja_id": string,"numero_externo": string,"qualidade": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"data_venda": string,"id"?: string,"imposto_bps": number,"loja_id": string,"numero_externo": string,"qualidade"?: string | null,"status"?: string
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"data_venda"?: string,"id"?: string,"imposto_bps"?: number,"loja_id"?: string,"numero_externo"?: string,"qualidade"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pedidos_loja_id_fkey"
      columns: ["loja_id"]
isOneToOne: false
      referencedRelation: "lojas"
      referencedColumns: ["id"]
    }
                  ]
                },"pendencias": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"detalhe": string,"id": string,"importacao_linha_id": string | null,"item_id": string | null,"pedido_id": string | null,"resolvida_em": string | null,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"detalhe": string,"id"?: string,"importacao_linha_id"?: string | null,"item_id"?: string | null,"pedido_id"?: string | null,"resolvida_em"?: string | null,"tipo": string
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"detalhe"?: string,"id"?: string,"importacao_linha_id"?: string | null,"item_id"?: string | null,"pedido_id"?: string | null,"resolvida_em"?: string | null,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pendencias_importacao_linha_id_fkey"
      columns: ["importacao_linha_id"]
isOneToOne: false
      referencedRelation: "importacao_linhas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pendencias_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "itens_pedido"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pendencias_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "v_itens_pedido_operador"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pendencias_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pendencias_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "v_pedido_margem"
      referencedColumns: ["pedido_id"]
    }
                  ]
                },"perfis_usuario": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"criado_em": string,"id": string,"nome": string,"papel": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"id": string,"nome": string,"papel": string
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome"?: string,"papel"?: string
                  }
                  Relationships: [
                    
                  ]
                },"plataformas": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"id": string,"nome": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome": string,"slug": string
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"produtos": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"criado_em": string,"id": string,"nome": string,"sku_interno": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome": string,"sku_interno": string
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome"?: string,"sku_interno"?: string
                  }
                  Relationships: [
                    
                  ]
                },"skus_plataforma": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"id": string,"loja_id": string,"produto_id": string,"sku_externo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"id"?: string,"loja_id": string,"produto_id": string,"sku_externo": string
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"id"?: string,"loja_id"?: string,"produto_id"?: string,"sku_externo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "skus_plataforma_loja_id_fkey"
      columns: ["loja_id"]
isOneToOne: false
      referencedRelation: "lojas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "skus_plataforma_produto_id_fkey"
      columns: ["produto_id"]
isOneToOne: false
      referencedRelation: "produtos"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "v_itens_pedido_operador": {
                  Row: {
                    "atualizado_em": string,"chave_item": string,"criado_em": string,"id": string,"pedido_id": string,"preco_unit": number,"produto_id": string | null,"quantidade": number,"sku_externo": string
                  }
                  ComputedFields: never
                  Insert: {
                           "atualizado_em"?: string | null,"chave_item"?: string | null,"criado_em"?: string | null,"id"?: string | null,"pedido_id"?: string | null,"preco_unit"?: number | null,"produto_id"?: string | null,"quantidade"?: number | null,"sku_externo"?: string | null
                         }
                        Update: {
                           "atualizado_em"?: string | null,"chave_item"?: string | null,"criado_em"?: string | null,"id"?: string | null,"pedido_id"?: string | null,"preco_unit"?: number | null,"produto_id"?: string | null,"quantidade"?: number | null,"sku_externo"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "itens_pedido_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "itens_pedido_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "v_pedido_margem"
      referencedColumns: ["pedido_id"]
    },{
      foreignKeyName: "itens_pedido_produto_id_fkey"
      columns: ["produto_id"]
isOneToOne: false
      referencedRelation: "produtos"
      referencedColumns: ["id"]
    }
                  ]
                },"v_metas_operador": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"faturamento": number,"id": string,"mes": string,"plataforma_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "atualizado_em"?: string | null,"criado_em"?: string | null,"faturamento"?: number | null,"id"?: string | null,"mes"?: string | null,"plataforma_id"?: string | null
                         }
                        Update: {
                           "atualizado_em"?: string | null,"criado_em"?: string | null,"faturamento"?: number | null,"id"?: string | null,"mes"?: string | null,"plataforma_id"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "metas_plataforma_id_fkey"
      columns: ["plataforma_id"]
isOneToOne: false
      referencedRelation: "plataformas"
      referencedColumns: ["id"]
    }
                  ]
                },"v_pedido_margem": {
                  Row: {
                    "custo_total": number,"data_venda": string,"embalagem_total": number,"faturamento_bruto": number,"imposto_bps": number,"imposto_valor": number | null,"loja_id": string,"margem": number | null,"margem_pct_bps": number | null,"margem_provisoria": boolean,"numero_externo": string,"pedido_id": string,"soma_lancamentos": number,"status": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "pedidos_loja_id_fkey"
      columns: ["loja_id"]
isOneToOne: false
      referencedRelation: "lojas"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "buscar_pedidos":
{ Args: { "p_busca"?: string,"p_fim"?: string,"p_inicio"?: string,"p_loja_id"?: string,"p_pagina"?: number,"p_plataforma_id"?: string,"p_por_pagina"?: number,"p_status"?: string }; Returns: Json
                           },
"concluir_devolucao":
{ Args: { "p_condicao": string,"p_data_conclusao": string,"p_devolucao_id": string }; Returns: Json
                           },
"confirmar_importacao":
{ Args: { "p_importacao_id": string }; Returns: Json
                           },
"criar_previsualizacao":
{ Args: { "p_arquivo_hash": string,"p_arquivo_nome": string,"p_importacao_id"?: string,"p_linhas": Json,"p_loja_id": string,"p_relatorio": string }; Returns: Json
                           },
"custo_vigente_em":
{ Args: { "p_data": string,"p_produto_id": string }; Returns: {
              "custo": number,"embalagem": number
            }[]
                           },
"desfazer_importacao":
{ Args: { "p_importacao_id": string }; Returns: Json
                           },
"eh_administrador":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"fechar_mes":
{ Args: { "p_mes": string,"p_plataforma_id"?: string }; Returns: Json
                           },
"imposto_vigente_em":
{ Args: { "p_data": string }; Returns: number
                           },
"papel_atual":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"perfil_tem_papel":
{ Args: { "papeis": (string)[] }; Returns: boolean
                           },
"rank_status":
{ Args: { "p_status": string }; Returns: number
                           },
"ranking_produtos":
{ Args: { "p_fim": string,"p_inicio": string,"p_limite"?: number,"p_lojas"?: (string)[] }; Returns: Json
                           },
"reabrir_mes":
{ Args: { "p_mes": string,"p_plataforma_id"?: string }; Returns: Json
                           },
"recalcular_status_devolucao":
{ Args: { "p_pedido_id": string }; Returns: undefined
                           },
"registrar_cancelamento":
{ Args: { "p_data": string,"p_motivo": string,"p_pedido_id": string }; Returns: Json
                           },
"registrar_devolucao":
{ Args: { "p_data_abertura": string,"p_item_id": string,"p_motivo": string,"p_pedido_id": string,"p_quantidade": number }; Returns: Json
                           },
"resolver_pendencia":
{ Args: { "p_decisao"?: string,"p_pendencia_id": string }; Returns: Json
                           },
"resolver_produto_sku":
{ Args: { "p_loja_id": string,"p_sku_externo": string }; Returns: string
                           },
"resumo_periodo":
{ Args: { "p_fim": string,"p_inicio": string,"p_lojas"?: (string)[] }; Returns: Json
                           },
"serie_periodo":
{ Args: { "p_fim": string,"p_granularidade": string,"p_inicio": string,"p_lojas"?: (string)[] }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
