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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_links: {
        Row: {
          active: boolean
          hint: string
          provider: string
          saved_at: string
          sealed: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          hint?: string
          provider: string
          saved_at?: string
          sealed: string
          user_id?: string
        }
        Update: {
          active?: boolean
          hint?: string
          provider?: string
          saved_at?: string
          sealed?: string
          user_id?: string
        }
        Relationships: []
      }
      criteria: {
        Row: {
          created_at: string
          id: string
          is_negative: boolean | null
          project_id: string
          score: number
          sentence_ids: string[]
          sentence_text: string
          source: string
          text: string
          type: string
          user_id: string
          where_to_check: string
          why: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_negative?: never
          project_id: string
          score: number
          sentence_ids?: string[]
          sentence_text?: string
          source?: string
          text: string
          type: string
          user_id?: string
          where_to_check?: string
          why?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_negative?: never
          project_id?: string
          score?: number
          sentence_ids?: string[]
          sentence_text?: string
          source?: string
          text?: string
          type?: string
          user_id?: string
          where_to_check?: string
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: "criteria_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      garden_docs: {
        Row: {
          data: NonNullable<Json>
          id: string
          saved_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          saved_at?: string
          user_id?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          saved_at?: string
          user_id?: string
        }
        Relationships: []
      }
      garden_locks: {
        Row: {
          holder: string
          id: string
          turn: number
          until: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          holder: string
          id: string
          turn?: number
          until: string
          user_id?: string
        }
        Update: {
          holder?: string
          id?: string
          turn?: number
          until?: string
          user_id?: string
        }
        Relationships: []
      }
      garden_people: {
        Row: {
          added_at: string
          email: string
          role: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          email: string
          role?: string
        }
        Update: {
          added_at?: string
          email?: string
          role?: string
        }
        Relationships: []
      }
      google_links: {
        Row: {
          email: string
          linked_at: string
          sealed: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email?: string
          linked_at?: string
          sealed: string
          user_id?: string
        }
        Update: {
          email?: string
          linked_at?: string
          sealed?: string
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          auto_suggest: boolean
          created_at: string
          criterion_goal: number
          id: string
          ideas_per_ask: number
          name: string
          negative_score_far: number
          negative_score_near: number
          own_voice: string
          prompt: string
          rules: string
          score_max: number
          score_min: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_suggest?: boolean
          created_at?: string
          criterion_goal?: number
          id?: string
          ideas_per_ask?: number
          name: string
          negative_score_far?: number
          negative_score_near?: number
          own_voice?: string
          prompt?: string
          rules?: string
          score_max?: number
          score_min?: number
          user_id?: string
        }
        Update: {
          auto_suggest?: boolean
          created_at?: string
          criterion_goal?: number
          id?: string
          ideas_per_ask?: number
          name?: string
          negative_score_far?: number
          negative_score_near?: number
          own_voice?: string
          prompt?: string
          rules?: string
          score_max?: number
          score_min?: number
          user_id?: string
        }
        Relationships: []
      }
      sentences: {
        Row: {
          id: string
          position: number
          project_id: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          position: number
          project_id: string
          text: string
          user_id?: string
        }
        Update: {
          id?: string
          position?: number
          project_id?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sentences_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ai_use: { Args: { p_provider: string }; Returns: boolean }
      garden_lock: {
        Args: { p_holder: string; p_id: string; p_ms: number }
        Returns: Json
      }
      garden_put: { Args: { p_data: string; p_id: string }; Returns: string }
      garden_role: { Args: Record<PropertyKey, never>; Returns: string }
      is_allowed_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
