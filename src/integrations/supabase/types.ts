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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      chapters: {
        Row: {
          chapter_name: string
          created_at: string
          id: string
          sort_order: number
          subject_id: string
        }
        Insert: {
          chapter_name: string
          created_at?: string
          id?: string
          sort_order?: number
          subject_id: string
        }
        Update: {
          chapter_name?: string
          created_at?: string
          id?: string
          sort_order?: number
          subject_id?: string
        }
        Relationships: []
      }
      exam_results: {
        Row: {
          auto_submitted: boolean
          chapter_names: string[]
          created_at: string
          exam_key: string
          exam_metadata: Json | null
          id: string
          paper_name: string | null
          score: number
          subject_name: string
          time_taken_sec: number
          total_questions: number
          user_id: string
        }
        Insert: {
          auto_submitted?: boolean
          chapter_names?: string[]
          created_at?: string
          exam_key: string
          exam_metadata?: Json | null
          id?: string
          paper_name?: string | null
          score: number
          subject_name: string
          time_taken_sec: number
          total_questions: number
          user_id: string
        }
        Update: {
          auto_submitted?: boolean
          chapter_names?: string[]
          created_at?: string
          exam_key?: string
          exam_metadata?: Json | null
          id?: string
          paper_name?: string | null
          score?: number
          subject_name?: string
          time_taken_sec?: number
          total_questions?: number
          user_id?: string
        }
        Relationships: []
      }
      mcq_extraction_jobs: {
        Row: {
          attempt_count: number
          cancel_requested: boolean
          chapter_id: string
          created_at: string
          created_by: string | null
          current_chunk: number
          error_message: string | null
          file_name: string | null
          file_size_bytes: number | null
          finished_at: string | null
          id: string
          inserted_count: number
          last_error_code: string | null
          last_heartbeat_at: string | null
          paper_id: string
          progress_message: string | null
          progress_pct: number
          progress_stage: string
          recovery_note: string | null
          started_at: string | null
          status: string
          storage_path: string
          subject_id: string
          timeout_at: string | null
          total_chunks: number | null
          total_pages: number | null
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          cancel_requested?: boolean
          chapter_id: string
          created_at?: string
          created_by?: string | null
          current_chunk?: number
          error_message?: string | null
          file_name?: string | null
          file_size_bytes?: number | null
          finished_at?: string | null
          id?: string
          inserted_count?: number
          last_error_code?: string | null
          last_heartbeat_at?: string | null
          paper_id: string
          progress_message?: string | null
          progress_pct?: number
          progress_stage?: string
          recovery_note?: string | null
          started_at?: string | null
          status?: string
          storage_path: string
          subject_id: string
          timeout_at?: string | null
          total_chunks?: number | null
          total_pages?: number | null
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          cancel_requested?: boolean
          chapter_id?: string
          created_at?: string
          created_by?: string | null
          current_chunk?: number
          error_message?: string | null
          file_name?: string | null
          file_size_bytes?: number | null
          finished_at?: string | null
          id?: string
          inserted_count?: number
          last_error_code?: string | null
          last_heartbeat_at?: string | null
          paper_id?: string
          progress_message?: string | null
          progress_pct?: number
          progress_stage?: string
          recovery_note?: string | null
          started_at?: string | null
          status?: string
          storage_path?: string
          subject_id?: string
          timeout_at?: string | null
          total_chunks?: number | null
          total_pages?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      mcq_questions: {
        Row: {
          chapter_id: string
          correct_index: number
          created_at: string
          created_by: string | null
          explanation: string | null
          extraction_job_id: string | null
          id: string
          image_description: string | null
          image_url: string | null
          option_a: string
          option_b: string
          option_c: string
          option_d: string
          paper_id: string
          question: string
          source_chunk: number | null
          source_page: number | null
          source_pdf: string | null
          status: string
          subject_id: string
          updated_at: string
        }
        Insert: {
          chapter_id: string
          correct_index: number
          created_at?: string
          created_by?: string | null
          explanation?: string | null
          extraction_job_id?: string | null
          id?: string
          image_description?: string | null
          image_url?: string | null
          option_a: string
          option_b: string
          option_c: string
          option_d: string
          paper_id: string
          question: string
          source_chunk?: number | null
          source_page?: number | null
          source_pdf?: string | null
          status?: string
          subject_id: string
          updated_at?: string
        }
        Update: {
          chapter_id?: string
          correct_index?: number
          created_at?: string
          created_by?: string | null
          explanation?: string | null
          extraction_job_id?: string | null
          id?: string
          image_description?: string | null
          image_url?: string | null
          option_a?: string
          option_b?: string
          option_c?: string
          option_d?: string
          paper_id?: string
          question?: string
          source_chunk?: number | null
          source_page?: number | null
          source_pdf?: string | null
          status?: string
          subject_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      mcq_questions_backup: {
        Row: {
          backup_id: string
          backup_taken_at: string
          chapter_id: string | null
          correct_index: number | null
          created_at: string | null
          explanation: string | null
          id: string
          image_description: string | null
          option_a: string | null
          option_b: string | null
          option_c: string | null
          option_d: string | null
          original_data: Json
          paper_id: string | null
          question: string | null
          source_page: number | null
          source_pdf: string | null
          status: string | null
          subject_id: string | null
        }
        Insert: {
          backup_id?: string
          backup_taken_at?: string
          chapter_id?: string | null
          correct_index?: number | null
          created_at?: string | null
          explanation?: string | null
          id: string
          image_description?: string | null
          option_a?: string | null
          option_b?: string | null
          option_c?: string | null
          option_d?: string | null
          original_data: Json
          paper_id?: string | null
          question?: string | null
          source_page?: number | null
          source_pdf?: string | null
          status?: string | null
          subject_id?: string | null
        }
        Update: {
          backup_id?: string
          backup_taken_at?: string
          chapter_id?: string | null
          correct_index?: number | null
          created_at?: string | null
          explanation?: string | null
          id?: string
          image_description?: string | null
          option_a?: string | null
          option_b?: string | null
          option_c?: string | null
          option_d?: string | null
          original_data?: Json
          paper_id?: string | null
          question?: string | null
          source_page?: number | null
          source_pdf?: string | null
          status?: string | null
          subject_id?: string | null
        }
        Relationships: []
      }
      notes: {
        Row: {
          chapter_id: string
          created_at: string
          description: string | null
          id: string
          paper_id: string
          pdf_url: string
          storage_path: string
          subject_id: string
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          chapter_id: string
          created_at?: string
          description?: string | null
          id?: string
          paper_id: string
          pdf_url: string
          storage_path: string
          subject_id: string
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          chapter_id?: string
          created_at?: string
          description?: string | null
          id?: string
          paper_id?: string
          pdf_url?: string
          storage_path?: string
          subject_id?: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          college: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          institution: string | null
          klass: string | null
          name: string | null
          phone: string | null
          phone_number: string | null
          standard: string | null
          study_group: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          college?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          institution?: string | null
          klass?: string | null
          name?: string | null
          phone?: string | null
          phone_number?: string | null
          standard?: string | null
          study_group?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          college?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          institution?: string | null
          klass?: string | null
          name?: string | null
          phone?: string | null
          phone_number?: string | null
          standard?: string | null
          study_group?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      revision_syllabus: {
        Row: {
          chapters: Json
          client_id: string
          created_at: string
          id: string
          name: string
          routine: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          chapters?: Json
          client_id: string
          created_at?: string
          id?: string
          name: string
          routine?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          chapters?: Json
          client_id?: string
          created_at?: string
          id?: string
          name?: string
          routine?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      routines: {
        Row: {
          created_at: string
          day_of_week: number
          id: string
          start_time: string
          subject_name: string
          topic_name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          id?: string
          start_time: string
          subject_name: string
          topic_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          id?: string
          start_time?: string
          subject_name?: string
          topic_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_progress: {
        Row: {
          chapter_id: string
          completed_at: string | null
          created_at: string
          id: string
          is_completed: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          chapter_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          is_completed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          chapter_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          is_completed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      get_exam_rank: {
        Args: { _exam_key: string; _score: number; _time_taken_sec: number }
        Returns: {
          rank: number
          total: number
        }[]
      }
      get_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          name: string
          rank: number
          total_points: number
          user_id: string
        }[]
      }
      get_mcq_chapter_stats: {
        Args: never
        Returns: {
          approved_count: number
          chapter_id: string
          paper_id: string
          pending_count: number
          subject_id: string
        }[]
      }
      get_random_mcqs: {
        Args: { _chapter_ids: string[]; _count: number }
        Returns: {
          chapter_id: string
          correct_index: number
          created_at: string
          created_by: string | null
          explanation: string | null
          extraction_job_id: string | null
          id: string
          image_description: string | null
          image_url: string | null
          option_a: string
          option_b: string
          option_c: string
          option_d: string
          paper_id: string
          question: string
          source_chunk: number | null
          source_page: number | null
          source_pdf: string | null
          status: string
          subject_id: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "mcq_questions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_syllabus_progress: {
        Args: { _user_id: string }
        Returns: {
          completed_chapters: number
          pct: number
          subject_id: string
          total_chapters: number
        }[]
      }
      get_user_rank: {
        Args: { _user_id: string }
        Returns: {
          rank: number
          total_points: number
          total_users: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "user"],
    },
  },
} as const
