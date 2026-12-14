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
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string | null
          id?: string
        }
        Relationships: []
      }
      booking_history: {
        Row: {
          booking_id: string
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["booking_status"] | null
          id: string
          note: string | null
          to_status: Database["public"]["Enums"]["booking_status"]
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["booking_status"] | null
          id?: string
          note?: string | null
          to_status: Database["public"]["Enums"]["booking_status"]
        }
        Update: {
          booking_id?: string
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["booking_status"] | null
          id?: string
          note?: string | null
          to_status?: Database["public"]["Enums"]["booking_status"]
        }
        Relationships: [
          {
            foreignKeyName: "booking_history_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          activity_name: string
          admin_note: string | null
          applicant_note: string | null
          booking_date: string
          cohort: string | null
          created_at: string
          end_time: string
          faculty: string | null
          full_name: string
          id: string
          nim: string | null
          organization_name: string | null
          participants: number
          purpose: string
          requester_type: Database["public"]["Enums"]["requester_type"]
          room_id: string
          start_time: string
          status: Database["public"]["Enums"]["booking_status"]
          study_program: string | null
          ticket_hash: string
          ticket_hint: string
          updated_at: string
          work_unit: string | null
        }
        ComputedFields: never
        Insert: {
          activity_name: string
          admin_note?: string | null
          applicant_note?: string | null
          booking_date: string
          cohort?: string | null
          created_at?: string
          end_time: string
          faculty?: string | null
          full_name: string
          id?: string
          nim?: string | null
          organization_name?: string | null
          participants: number
          purpose: string
          requester_type: Database["public"]["Enums"]["requester_type"]
          room_id: string
          start_time: string
          status?: Database["public"]["Enums"]["booking_status"]
          study_program?: string | null
          ticket_hash: string
          ticket_hint: string
          updated_at?: string
          work_unit?: string | null
        }
        Update: {
          activity_name?: string
          admin_note?: string | null
          applicant_note?: string | null
          booking_date?: string
          cohort?: string | null
          created_at?: string
          end_time?: string
          faculty?: string | null
          full_name?: string
          id?: string
          nim?: string | null
          organization_name?: string | null
          participants?: number
          purpose?: string
          requester_type?: Database["public"]["Enums"]["requester_type"]
          room_id?: string
          start_time?: string
          status?: Database["public"]["Enums"]["booking_status"]
          study_program?: string | null
          ticket_hash?: string
          ticket_hint?: string
          updated_at?: string
          work_unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenances: {
        Row: {
          created_at: string
          end_date: string
          id: string
          kind: string
          reason: string | null
          room_id: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          kind?: string
          reason?: string | null
          room_id: string
          start_date: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          kind?: string
          reason?: string | null
          room_id?: string
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenances_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          hits: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          key: string
          window_start: string
        }
        Update: {
          hits?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      rooms: {
        Row: {
          capacity: number
          category: string
          close_time: string
          created_at: string
          description: string | null
          facilities: string[]
          id: string
          is_active: boolean
          is_demo: boolean
          location: string
          name: string
          open_time: string
          photo_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          category: string
          close_time?: string
          created_at?: string
          description?: string | null
          facilities?: string[]
          id?: string
          is_active?: boolean
          is_demo?: boolean
          location: string
          name: string
          open_time?: string
          photo_url?: string | null
          updated_at?: string
        }
        Update: {
          capacity?: number
          category?: string
          close_time?: string
          created_at?: string
          description?: string | null
          facilities?: string[]
          id?: string
          is_active?: boolean
          is_demo?: boolean
          location?: string
          name?: string
          open_time?: string
          photo_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          buffer_minutes: number
          cancellation_policy: string
          default_close_time: string
          default_open_time: string
          holidays: string[]
          id: number
          max_duration_minutes: number
          min_lead_hours: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buffer_minutes?: number
          cancellation_policy?: string
          default_close_time?: string
          default_open_time?: string
          holidays?: string[]
          id?: number
          max_duration_minutes?: number
          min_lead_hours?: number
          updated_at?: string
        }
        Update: {
          buffer_minutes?: number
          cancellation_policy?: string
          default_close_time?: string
          default_open_time?: string
          holidays?: string[]
          id?: number
          max_duration_minutes?: number
          min_lead_hours?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_add_maintenance: {
        Args: {
          _end_date: string
          _kind: string
          _reason: string
          _room_id: string
          _start_date: string
        }
        Returns: string
      }
      admin_set_status: {
        Args: {
          _admin_note: string
          _applicant_note: string
          _booking_id: string
          _status: Database["public"]["Enums"]["booking_status"]
        }
        Returns: undefined
      }
      check_booking: {
        Args: { _code: string }
        Returns: {
          activity_name: string
          applicant_note: string
          booking_date: string
          created_at: string
          end_time: string
          room_name: string
          start_time: string
          status: Database["public"]["Enums"]["booking_status"]
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hit_rate_limit: {
        Args: { _key: string; _max: number; _window_seconds: number }
        Returns: boolean
      }
      public_schedule: {
        Args: { _from: string; _to: string }
        Returns: {
          booking_date: string
          end_time: string
          room_id: string
          start_time: string
          status: Database["public"]["Enums"]["booking_status"]
        }[]
      }
      submit_booking: { Args: { p: Json }; Returns: string }
    }
    Enums: {
      app_role: "admin"
      booking_status:
        | "menunggu"
        | "disetujui"
        | "ditolak"
        | "dibatalkan"
        | "selesai"
        | "perlu_perbaikan"
      requester_type: "mahasiswa" | "dosen" | "staf" | "organisasi"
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
      app_role: ["admin"],
      booking_status: [
        "menunggu",
        "disetujui",
        "ditolak",
        "dibatalkan",
        "selesai",
        "perlu_perbaikan",
      ],
      requester_type: ["mahasiswa", "dosen", "staf", "organisasi"],
    },
  },
} as const
