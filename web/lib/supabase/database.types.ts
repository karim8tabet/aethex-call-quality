export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      agent_versions: {
        Row: {
          agent_id: string;
          config: Json;
          created_at: string;
          id: string;
          kind: string;
          note: string | null;
          org_id: string;
          version_number: number;
        };
        Insert: {
          agent_id: string;
          config?: Json;
          created_at?: string;
          id?: string;
          kind: string;
          note?: string | null;
          org_id: string;
          version_number: number;
        };
        Update: {
          agent_id?: string;
          config?: Json;
          created_at?: string;
          id?: string;
          kind?: string;
          note?: string | null;
          org_id?: string;
          version_number?: number;
        };
        Relationships: [
          {
            foreignKeyName: "agent_versions_agent_id_org_id_fkey";
            columns: ["agent_id", "org_id"];
            isOneToOne: false;
            referencedRelation: "agents";
            referencedColumns: ["id", "org_id"];
          },
        ];
      };
      agents: {
        Row: {
          aethex_agent_id: string | null;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          org_id: string;
        };
        Insert: {
          aethex_agent_id?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          org_id: string;
        };
        Update: {
          aethex_agent_id?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          org_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agents_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      call_events: {
        Row: {
          at_s: number;
          call_id: string;
          details: Json;
          id: number;
          ok: boolean;
          org_id: string;
          type: string;
          value_s: number | null;
        };
        Insert: {
          at_s: number;
          call_id: string;
          details?: Json;
          id?: never;
          ok: boolean;
          org_id: string;
          type: string;
          value_s?: number | null;
        };
        Update: {
          at_s?: number;
          call_id?: string;
          details?: Json;
          id?: never;
          ok?: boolean;
          org_id?: string;
          type?: string;
          value_s?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "call_events_call_id_org_id_fkey";
            columns: ["call_id", "org_id"];
            isOneToOne: false;
            referencedRelation: "calls";
            referencedColumns: ["id", "org_id"];
          },
        ];
      };
      call_metrics: {
        Row: {
          avg_reply_delay_s: number | null;
          call_id: string;
          interruptions_handled: number;
          interruptions_total: number;
          language_switches_followed: number;
          language_switches_total: number;
          org_id: string;
          p90_reply_delay_s: number | null;
        };
        Insert: {
          avg_reply_delay_s?: number | null;
          call_id: string;
          interruptions_handled: number;
          interruptions_total: number;
          language_switches_followed: number;
          language_switches_total: number;
          org_id: string;
          p90_reply_delay_s?: number | null;
        };
        Update: {
          avg_reply_delay_s?: number | null;
          call_id?: string;
          interruptions_handled?: number;
          interruptions_total?: number;
          language_switches_followed?: number;
          language_switches_total?: number;
          org_id?: string;
          p90_reply_delay_s?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "call_metrics_call_id_org_id_fkey";
            columns: ["call_id", "org_id"];
            isOneToOne: false;
            referencedRelation: "calls";
            referencedColumns: ["id", "org_id"];
          },
        ];
      };
      calls: {
        Row: {
          aethex_call_id: string | null;
          agent_audio_path: string | null;
          agent_version_id: string;
          caller_audio_path: string | null;
          cost_credits_est: number | null;
          created_at: string;
          duration_s: number | null;
          error: string | null;
          id: string;
          is_demo: boolean;
          org_id: string;
          recorded_at: string;
          source: string;
          status: string;
          test_script_id: string | null;
        };
        Insert: {
          aethex_call_id?: string | null;
          agent_audio_path?: string | null;
          agent_version_id: string;
          caller_audio_path?: string | null;
          cost_credits_est?: number | null;
          created_at?: string;
          duration_s?: number | null;
          error?: string | null;
          id?: string;
          is_demo?: boolean;
          org_id: string;
          recorded_at?: string;
          source?: string;
          status?: string;
          test_script_id?: string | null;
        };
        Update: {
          aethex_call_id?: string | null;
          agent_audio_path?: string | null;
          agent_version_id?: string;
          caller_audio_path?: string | null;
          cost_credits_est?: number | null;
          created_at?: string;
          duration_s?: number | null;
          error?: string | null;
          id?: string;
          is_demo?: boolean;
          org_id?: string;
          recorded_at?: string;
          source?: string;
          status?: string;
          test_script_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "calls_agent_version_id_org_id_fkey";
            columns: ["agent_version_id", "org_id"];
            isOneToOne: false;
            referencedRelation: "agent_versions";
            referencedColumns: ["id", "org_id"];
          },
          {
            foreignKeyName: "calls_test_script_id_org_id_fkey";
            columns: ["test_script_id", "org_id"];
            isOneToOne: false;
            referencedRelation: "test_scripts";
            referencedColumns: ["id", "org_id"];
          },
        ];
      };
      fix_proposals: {
        Row: {
          agent_version_id: string;
          call_ids: string[];
          created_at: string;
          current_config: Json;
          id: string;
          model: string;
          org_id: string;
          proposed_config: Json;
          rationale: string;
          status: string;
        };
        Insert: {
          agent_version_id: string;
          call_ids?: string[];
          created_at?: string;
          current_config: Json;
          id?: string;
          model: string;
          org_id: string;
          proposed_config: Json;
          rationale: string;
          status?: string;
        };
        Update: {
          agent_version_id?: string;
          call_ids?: string[];
          created_at?: string;
          current_config?: Json;
          id?: string;
          model?: string;
          org_id?: string;
          proposed_config?: Json;
          rationale?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fix_proposals_agent_version_id_org_id_fkey";
            columns: ["agent_version_id", "org_id"];
            isOneToOne: false;
            referencedRelation: "agent_versions";
            referencedColumns: ["id", "org_id"];
          },
        ];
      };
      memberships: {
        Row: {
          created_at: string;
          org_id: string;
          role: Database["public"]["Enums"]["member_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          org_id: string;
          role?: Database["public"]["Enums"]["member_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          org_id?: string;
          role?: Database["public"]["Enums"]["member_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          created_at: string;
          id: string;
          name: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      speech_segments: {
        Row: {
          call_id: string;
          end_s: number;
          id: number;
          language: string | null;
          org_id: string;
          speaker: string;
          start_s: number;
          text: string;
        };
        Insert: {
          call_id: string;
          end_s: number;
          id?: never;
          language?: string | null;
          org_id: string;
          speaker: string;
          start_s: number;
          text?: string;
        };
        Update: {
          call_id?: string;
          end_s?: number;
          id?: never;
          language?: string | null;
          org_id?: string;
          speaker?: string;
          start_s?: number;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "speech_segments_call_id_org_id_fkey";
            columns: ["call_id", "org_id"];
            isOneToOne: false;
            referencedRelation: "calls";
            referencedColumns: ["id", "org_id"];
          },
        ];
      };
      test_scripts: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          org_id: string;
          steps: Json;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          org_id: string;
          steps?: Json;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          org_id?: string;
          steps?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "test_scripts_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      webhook_events: {
        Row: {
          event_id: string;
          event_type: string;
          org_id: string | null;
          payload: Json;
          processed_at: string | null;
          received_at: string;
        };
        Insert: {
          event_id: string;
          event_type: string;
          org_id?: string | null;
          payload: Json;
          processed_at?: string | null;
          received_at?: string;
        };
        Update: {
          event_id?: string;
          event_type?: string;
          org_id?: string | null;
          payload?: Json;
          processed_at?: string | null;
          received_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "webhook_events_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      can_write: { Args: { target_org: string }; Returns: boolean };
      is_member: { Args: { target_org: string }; Returns: boolean };
      path_org: { Args: { object_name: string }; Returns: string };
    };
    Enums: {
      member_role: "owner" | "admin" | "viewer";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      member_role: ["owner", "admin", "viewer"],
    },
  },
} as const;
