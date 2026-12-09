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
      body_weights: {
        Row: {
          measured_on: string
          profile_id: string
          weight_lbs: number
        }
        ComputedFields: never
        Insert: {
          measured_on: string
          profile_id: string
          weight_lbs: number
        }
        Update: {
          measured_on?: string
          profile_id?: string
          weight_lbs?: number
        }
        Relationships: [
          {
            foreignKeyName: "body_weights_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          session_exercise_id: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          session_exercise_id?: string | null
          session_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          session_exercise_id?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      crew_invites: {
        Row: {
          created_at: string
          crew_id: string
          invited_by: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crew_id: string
          invited_by: string
          profile_id: string
        }
        Update: {
          created_at?: string
          crew_id?: string
          invited_by?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crew_invites_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_invites_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crew_members: {
        Row: {
          crew_id: string
          joined_at: string
          profile_id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          crew_id: string
          joined_at?: string
          profile_id: string
          role?: string
        }
        Update: {
          crew_id?: string
          joined_at?: string
          profile_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "crew_members_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crews: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "crews_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_settings: {
        Row: {
          cues: string | null
          exercise_id: number
          pr_since: string | null
          profile_id: string
          progression: string | null
          target_reps: number | null
          video_url: string | null
          weight_increment: number | null
        }
        ComputedFields: never
        Insert: {
          cues?: string | null
          exercise_id: number
          pr_since?: string | null
          profile_id: string
          progression?: string | null
          target_reps?: number | null
          video_url?: string | null
          weight_increment?: number | null
        }
        Update: {
          cues?: string | null
          exercise_id?: number
          pr_since?: string | null
          profile_id?: string
          progression?: string | null
          target_reps?: number | null
          video_url?: string | null
          weight_increment?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exercise_settings_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_settings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exercises: {
        Row: {
          archived_at: string | null
          cardio_metric: string | null
          category: string
          created_at: string
          created_by: string | null
          cues: string | null
          id: number
          merged_into: number | null
          muscle_groups: string[]
          muscle_weights: Json | null
          name: string
          target_reps: number | null
          unit: string
          video_url: string | null
          weight_increment: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          cardio_metric?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          cues?: string | null
          id?: never
          merged_into?: number | null
          muscle_groups?: string[]
          muscle_weights?: Json | null
          name: string
          target_reps?: number | null
          unit?: string
          video_url?: string | null
          weight_increment?: number
        }
        Update: {
          archived_at?: string | null
          cardio_metric?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          cues?: string | null
          id?: never
          merged_into?: number | null
          muscle_groups?: string[]
          muscle_weights?: Json | null
          name?: string
          target_reps?: number | null
          unit?: string
          video_url?: string | null
          weight_increment?: number
        }
        Relationships: [
          {
            foreignKeyName: "exercises_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercises_merged_into_fkey"
            columns: ["merged_into"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          body: string
          context: string | null
          created_at: string
          id: string
          issue_url: string | null
          kind: string
          profile_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          body: string
          context?: string | null
          created_at?: string
          id?: string
          issue_url?: string | null
          kind?: string
          profile_id: string
          status?: string
        }
        Update: {
          body?: string
          context?: string | null
          created_at?: string
          id?: string
          issue_url?: string | null
          kind?: string
          profile_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invite_links: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string
          max_uses: number
          revoked_at: string | null
          uses: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          max_uses: number
          revoked_at?: string | null
          uses?: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          max_uses?: number
          revoked_at?: string | null
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "invite_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          added_at: string
          email: string
          invited_by: string | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          email: string
          invited_by?: string | null
        }
        Update: {
          added_at?: string
          email?: string
          invited_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pain_logs: {
        Row: {
          created_at: string
          exercise_id: number
          id: string
          logged_on: string
          note: string | null
          profile_id: string
          rating: number
          session_exercise_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_id: number
          id: string
          logged_on: string
          note?: string | null
          profile_id: string
          rating: number
          session_exercise_id?: string | null
        }
        Update: {
          created_at?: string
          exercise_id?: number
          id?: string
          logged_on?: string
          note?: string | null
          profile_id?: string
          rating?: number
          session_exercise_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pain_logs_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pain_logs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pain_logs_session_exercise_id_fkey"
            columns: ["session_exercise_id"]
            isOneToOne: false
            referencedRelation: "session_exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          auth_user_id: string | null
          bio: string | null
          birth_year: number | null
          created_at: string
          display_name: string
          email: string
          height_in: number | null
          id: string
          is_admin: boolean
          preferences: NonNullable<Json>
          sex: string | null
          show_split: boolean
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          bio?: string | null
          birth_year?: number | null
          created_at?: string
          display_name: string
          email: string
          height_in?: number | null
          id?: string
          is_admin?: boolean
          preferences?: NonNullable<Json>
          sex?: string | null
          show_split?: boolean
        }
        Update: {
          auth_user_id?: string | null
          bio?: string | null
          birth_year?: number | null
          created_at?: string
          display_name?: string
          email?: string
          height_in?: number | null
          id?: string
          is_admin?: boolean
          preferences?: NonNullable<Json>
          sex?: string | null
          show_split?: boolean
        }
        Relationships: []
      }
      reactions: {
        Row: {
          created_at: string
          emoji: string
          profile_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          profile_id: string
          session_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          profile_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      rehab_logs: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          logged_on: string
          note: string | null
          pain: number | null
          profile_id: string
          session_id: string | null
          step_index: number
          track_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id: string
          logged_on: string
          note?: string | null
          pain?: number | null
          profile_id: string
          session_id?: string | null
          step_index: number
          track_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          logged_on?: string
          note?: string | null
          pain?: number | null
          profile_id?: string
          session_id?: string | null
          step_index?: number
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rehab_logs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rehab_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rehab_logs_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "rehab_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      rehab_tracks: {
        Row: {
          archived_at: string | null
          baseline_pain: number | null
          body_area: string
          created_at: string
          current_step: number
          equipment: string | null
          id: string
          integration: string
          profile_id: string
          routine_ids: string[]
          started_on: string
          steps: NonNullable<Json>
          template_key: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          baseline_pain?: number | null
          body_area: string
          created_at?: string
          current_step?: number
          equipment?: string | null
          id?: string
          integration?: string
          profile_id: string
          routine_ids?: string[]
          started_on?: string
          steps?: NonNullable<Json>
          template_key?: string | null
          title: string
        }
        Update: {
          archived_at?: string | null
          baseline_pain?: number | null
          body_area?: string
          created_at?: string
          current_step?: number
          equipment?: string | null
          id?: string
          integration?: string
          profile_id?: string
          routine_ids?: string[]
          started_on?: string
          steps?: NonNullable<Json>
          template_key?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rehab_tracks_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          kind: string
          tags: string[]
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind?: string
          tags?: string[]
          title: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind?: string
          tags?: string[]
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      routine_items: {
        Row: {
          exercise_id: number
          id: string
          owner_id: string
          position: number
          routine_id: string
          set_count: number
          superset_group: number | null
          target_reps: number | null
        }
        ComputedFields: never
        Insert: {
          exercise_id: number
          id?: string
          owner_id: string
          position: number
          routine_id: string
          set_count?: number
          superset_group?: number | null
          target_reps?: number | null
        }
        Update: {
          exercise_id?: number
          id?: string
          owner_id?: string
          position?: number
          routine_id?: string
          set_count?: number
          superset_group?: number | null
          target_reps?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "routine_items_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routine_items_routine_id_owner_id_fkey"
            columns: ["routine_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      routines: {
        Row: {
          archived_at: string | null
          created_at: string
          forked_from: string | null
          id: string
          name: string
          notes: string | null
          owner_id: string
          rotation_position: number | null
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          forked_from?: string | null
          id?: string
          name: string
          notes?: string | null
          owner_id: string
          rotation_position?: number | null
          tags?: string[]
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          forked_from?: string | null
          id?: string
          name?: string
          notes?: string | null
          owner_id?: string
          rotation_position?: number | null
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "routines_forked_from_fkey"
            columns: ["forked_from"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routines_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      session_exercises: {
        Row: {
          exercise_id: number
          id: string
          notes: string | null
          position: number
          pr_excluded_reason: string | null
          profile_id: string
          session_id: string
          superset_group: number | null
        }
        ComputedFields: never
        Insert: {
          exercise_id: number
          id: string
          notes?: string | null
          position: number
          pr_excluded_reason?: string | null
          profile_id: string
          session_id: string
          superset_group?: number | null
        }
        Update: {
          exercise_id?: number
          id?: string
          notes?: string | null
          position?: number
          pr_excluded_reason?: string | null
          profile_id?: string
          session_id?: string
          superset_group?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "session_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_exercises_session_id_profile_id_fkey"
            columns: ["session_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id", "profile_id"]
          },
        ]
      }
      sessions: {
        Row: {
          created_at: string
          finished_at: string | null
          id: string
          notes: string | null
          performed_on: string
          profile_id: string
          routine_id: string | null
          started_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finished_at?: string | null
          id: string
          notes?: string | null
          performed_on: string
          profile_id: string
          routine_id?: string | null
          started_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          id?: string
          notes?: string | null
          performed_on?: string
          profile_id?: string
          routine_id?: string | null
          started_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["id"]
          },
        ]
      }
      sets: {
        Row: {
          avg_hr: number | null
          calories: number | null
          completed_at: string | null
          distance_m: number | null
          duration_sec: number | null
          floors: number | null
          id: string
          profile_id: string
          reps: number | null
          rir: number | null
          session_exercise_id: string
          set_number: number
          steps: number | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          avg_hr?: number | null
          calories?: number | null
          completed_at?: string | null
          distance_m?: number | null
          duration_sec?: number | null
          floors?: number | null
          id: string
          profile_id: string
          reps?: number | null
          rir?: number | null
          session_exercise_id: string
          set_number: number
          steps?: number | null
          weight?: number | null
        }
        Update: {
          avg_hr?: number | null
          calories?: number | null
          completed_at?: string | null
          distance_m?: number | null
          duration_sec?: number | null
          floors?: number | null
          id?: string
          profile_id?: string
          reps?: number | null
          rir?: number | null
          session_exercise_id?: string
          set_number?: number
          steps?: number | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sets_session_exercise_id_profile_id_fkey"
            columns: ["session_exercise_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "session_exercises"
            referencedColumns: ["id", "profile_id"]
          },
        ]
      }
      streak_shields: {
        Row: {
          created_at: string
          profile_id: string
          reason: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          profile_id: string
          reason?: string
          week_start: string
        }
        Update: {
          created_at?: string
          profile_id?: string
          reason?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "streak_shields_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_crew_invite: { Args: { p_crew: string }; Returns: undefined }
      create_crew: { Args: { p_name: string }; Returns: string }
      merge_exercises: {
        Args: { p_from: number; p_into: number }
        Returns: undefined
      }
      redeem_invite: { Args: { p_code: string }; Returns: string }
      save_routine: { Args: { payload: Json }; Returns: string }
      save_session: { Args: { payload: Json }; Returns: undefined }
      set_rotation: { Args: { routine_ids: string[] }; Returns: undefined }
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
