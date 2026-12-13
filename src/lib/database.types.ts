export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      acertos: {
        Row: {
          casa_id: string
          criado_em: string
          descricao: string
          devolvido_em: string | null
          id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          casa_id: string
          criado_em?: string
          descricao: string
          devolvido_em?: string | null
          id?: string
          valor: number
        }
        Update: {
          casa_id?: string
          criado_em?: string
          descricao?: string
          devolvido_em?: string | null
          id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "acertos_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      casas: {
        Row: {
          criado_em: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          nome: string
        }
        Update: {
          criado_em?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      contas_fixas: {
        Row: {
          casa_id: string
          dia: number | null
          dividir: boolean
          id: string
          mes_id: string
          nome: string
          ordem: number
          valor: number
        }
        ComputedFields: never
        Insert: {
          casa_id: string
          dia?: number | null
          dividir?: boolean
          id?: string
          mes_id: string
          nome: string
          ordem?: number
          valor?: number
        }
        Update: {
          casa_id?: string
          dia?: number | null
          dividir?: boolean
          id?: string
          mes_id?: string
          nome?: string
          ordem?: number
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "contas_fixas_mes_id_casa_id_fkey"
            columns: ["mes_id", "casa_id"]
            isOneToOne: false
            referencedRelation: "meses"
            referencedColumns: ["id", "casa_id"]
          },
        ]
      }
      convites: {
        Row: {
          aceito_em: string | null
          aceito_por: string | null
          casa_id: string
          criado_em: string
          email: string
          id: string
          nome: string
          papel: Database["public"]["Enums"]["papel"]
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string | null
          aceito_por?: string | null
          casa_id: string
          criado_em?: string
          email: string
          id?: string
          nome: string
          papel?: Database["public"]["Enums"]["papel"]
        }
        Update: {
          aceito_em?: string | null
          aceito_por?: string | null
          casa_id?: string
          criado_em?: string
          email?: string
          id?: string
          nome?: string
          papel?: Database["public"]["Enums"]["papel"]
        }
        Relationships: [
          {
            foreignKeyName: "convites_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamentos: {
        Row: {
          casa_id: string
          cidade: string | null
          data: string | null
          descricao: string
          dica_banco: string | null
          id: string
          mes_id: string
          ordem: number
          parcela: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          casa_id: string
          cidade?: string | null
          data?: string | null
          descricao: string
          dica_banco?: string | null
          id?: string
          mes_id: string
          ordem: number
          parcela?: string | null
          valor: number
        }
        Update: {
          casa_id?: string
          cidade?: string | null
          data?: string | null
          descricao?: string
          dica_banco?: string | null
          id?: string
          mes_id?: string
          ordem?: number
          parcela?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_mes_id_casa_id_fkey"
            columns: ["mes_id", "casa_id"]
            isOneToOne: false
            referencedRelation: "meses"
            referencedColumns: ["id", "casa_id"]
          },
        ]
      }
      membros: {
        Row: {
          casa_id: string
          criado_em: string
          nome: string
          papel: Database["public"]["Enums"]["papel"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          casa_id: string
          criado_em?: string
          nome: string
          papel: Database["public"]["Enums"]["papel"]
          user_id: string
        }
        Update: {
          casa_id?: string
          criado_em?: string
          nome?: string
          papel?: Database["public"]["Enums"]["papel"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membros_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      meses: {
        Row: {
          casa_id: string
          criado_em: string
          fatura_arquivo: string | null
          fatura_total: number | null
          fatura_vencimento: string | null
          id: string
          ym: string
        }
        ComputedFields: never
        Insert: {
          casa_id: string
          criado_em?: string
          fatura_arquivo?: string | null
          fatura_total?: number | null
          fatura_vencimento?: string | null
          id?: string
          ym: string
        }
        Update: {
          casa_id?: string
          criado_em?: string
          fatura_arquivo?: string | null
          fatura_total?: number | null
          fatura_vencimento?: string | null
          id?: string
          ym?: string
        }
        Relationships: [
          {
            foreignKeyName: "meses_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      recebimentos: {
        Row: {
          casa_id: string
          criado_em: string
          data: string
          id: string
          mes_id: string
          obs: string | null
          tipo: Database["public"]["Enums"]["tipo_movimento"]
          valor: number
        }
        ComputedFields: never
        Insert: {
          casa_id: string
          criado_em?: string
          data?: string
          id?: string
          mes_id: string
          obs?: string | null
          tipo?: Database["public"]["Enums"]["tipo_movimento"]
          valor: number
        }
        Update: {
          casa_id?: string
          criado_em?: string
          data?: string
          id?: string
          mes_id?: string
          obs?: string | null
          tipo?: Database["public"]["Enums"]["tipo_movimento"]
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "recebimentos_mes_id_casa_id_fkey"
            columns: ["mes_id", "casa_id"]
            isOneToOne: false
            referencedRelation: "meses"
            referencedColumns: ["id", "casa_id"]
          },
        ]
      }
      regras: {
        Row: {
          atualizado_em: string
          casa_id: string
          categoria: string | null
          chave: string
          divisao: Database["public"]["Enums"]["divisao"] | null
          id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          casa_id: string
          categoria?: string | null
          chave: string
          divisao?: Database["public"]["Enums"]["divisao"] | null
          id?: string
        }
        Update: {
          atualizado_em?: string
          casa_id?: string
          categoria?: string | null
          chave?: string
          divisao?: Database["public"]["Enums"]["divisao"] | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "regras_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aceitar_convite: { Args: Record<PropertyKey, never>; Returns: string }
      criar_casa: {
        Args: { p_meu_nome: string; p_nome_casa: string }
        Returns: string
      }
      remover_fatura: {
        Args: { p_casa_id: string; p_ym: string }
        Returns: undefined
      }
      salvar_fatura: {
        Args: {
          p_arquivo: string
          p_casa_id: string
          p_lancamentos: Json
          p_total: number
          p_vencimento: string
          p_ym: string
        }
        Returns: string
      }
    }
    Enums: {
      divisao: "dividir" | "so_leitor" | "nenhum"
      papel: "dona" | "leitor"
      tipo_movimento: "contas" | "caixinha" | "retirada" | "me_deve"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      divisao: ["dividir", "so_leitor", "nenhum"],
      papel: ["dona", "leitor"],
      tipo_movimento: ["contas", "caixinha", "retirada", "me_deve"],
    },
  },
} as const
