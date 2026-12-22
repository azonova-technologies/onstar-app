/* Generated with Supabase MCP generate_typescript_types (project OnStar-Staging, 2026-11-05) and trimmed to
   Json, Database and the Tables helpers. Regenerate with `supabase gen types typescript --linked` to overwrite. */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: '14.18' };
  public: {
    Tables: {
      admins: {
        Row: { created_at: string; display_name: string | null; email: string };
        Insert: { created_at?: string; display_name?: string | null; email: string };
        Update: { created_at?: string; display_name?: string | null; email?: string };
        Relationships: [];
      };
      episodes: {
        Row: {
          cliffhanger: string | null;
          created_at: string;
          duration_seconds: number | null;
          error_reason: string | null;
          id: string;
          is_published: boolean;
          position: number;
          published_at: string | null;
          series_id: string;
          pending_stream_uid: string | null;
          pending_upload_started_at: string | null;
          stream_uid: string | null;
          thumbnail_url: string | null;
          title: string | null;
          updated_at: string;
          upload_started_at: string | null;
          video_status: string;
        };
        Insert: {
          cliffhanger?: string | null;
          created_at?: string;
          duration_seconds?: number | null;
          error_reason?: string | null;
          id?: string;
          is_published?: boolean;
          position: number;
          published_at?: string | null;
          series_id: string;
          pending_stream_uid?: string | null;
          pending_upload_started_at?: string | null;
          stream_uid?: string | null;
          thumbnail_url?: string | null;
          title?: string | null;
          updated_at?: string;
          upload_started_at?: string | null;
          video_status?: string;
        };
        Update: {
          cliffhanger?: string | null;
          created_at?: string;
          duration_seconds?: number | null;
          error_reason?: string | null;
          id?: string;
          is_published?: boolean;
          position?: number;
          published_at?: string | null;
          series_id?: string;
          pending_stream_uid?: string | null;
          pending_upload_started_at?: string | null;
          stream_uid?: string | null;
          thumbnail_url?: string | null;
          title?: string | null;
          updated_at?: string;
          upload_started_at?: string | null;
          video_status?: string;
        };
        Relationships: [];
      };
      feedback: {
        Row: {
          app_language: string;
          app_version: string;
          category: string;
          contact_email: string;
          contact_ok: boolean;
          contact_phone: string | null;
          created_at: string;
          id: string;
          internal_note: string;
          message: string;
          os_version: string;
          platform: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          app_language?: string;
          app_version?: string;
          category: string;
          contact_email?: string;
          contact_ok?: boolean;
          contact_phone?: string | null;
          created_at?: string;
          id?: string;
          internal_note?: string;
          message: string;
          os_version?: string;
          platform?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          app_language?: string;
          app_version?: string;
          category?: string;
          contact_email?: string;
          contact_ok?: boolean;
          contact_phone?: string | null;
          created_at?: string;
          id?: string;
          internal_note?: string;
          message?: string;
          os_version?: string;
          platform?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      search_suggestions: {
        Row: { created_at: string; position: number; term: string };
        Insert: { created_at?: string; position: number; term: string };
        Update: { created_at?: string; position?: number; term?: string };
        Relationships: [];
      };
      series: {
        Row: {
          cast_members: string[];
          created_at: string;
          created_by: string | null;
          free_episode_count: number;
          genre: string | null;
          hero_position: number | null;
          hook: string | null;
          id: string;
          language: string | null;
          like_count: number;
          planned_episodes: number;
          banner_r2_key: string | null;
          banner_url: string | null;
          poster_r2_key: string | null;
          poster_url: string | null;
          published_at: string | null;
          run_status: string;
          status: string;
          synopsis: string | null;
          tags: string[];
          title: string;
          trending_rank: number | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          cast_members?: string[];
          created_at?: string;
          created_by?: string | null;
          free_episode_count?: number;
          genre?: string | null;
          hero_position?: number | null;
          hook?: string | null;
          id: string;
          language?: string | null;
          like_count?: number;
          planned_episodes?: number;
          banner_r2_key?: string | null;
          banner_url?: string | null;
          poster_r2_key?: string | null;
          poster_url?: string | null;
          published_at?: string | null;
          run_status?: string;
          status?: string;
          synopsis?: string | null;
          tags?: string[];
          title: string;
          trending_rank?: number | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          cast_members?: string[];
          created_at?: string;
          created_by?: string | null;
          free_episode_count?: number;
          genre?: string | null;
          hero_position?: number | null;
          hook?: string | null;
          id?: string;
          language?: string | null;
          like_count?: number;
          planned_episodes?: number;
          banner_r2_key?: string | null;
          banner_url?: string | null;
          poster_r2_key?: string | null;
          poster_url?: string | null;
          published_at?: string | null;
          run_status?: string;
          status?: string;
          synopsis?: string | null;
          tags?: string[];
          title?: string;
          trending_rank?: number | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      admin_series_overview: {
        Row: {
          added: number | null;
          failed: number | null;
          free_episode_count: number | null;
          genre: string | null;
          held_back: number | null;
          hero_position: number | null;
          hook: string | null;
          id: string | null;
          language: string | null;
          live: number | null;
          needs_attention: boolean | null;
          planned_episodes: number | null;
          playable: number | null;
          poster_missing: boolean | null;
          poster_url: string | null;
          processing: number | null;
          ready: number | null;
          run_status: string | null;
          status: string | null;
          tags: string[] | null;
          title: string | null;
          trending_rank: number | null;
          updated_at: string | null;
          uploading: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      fail_stuck_uploads: { Args: never; Returns: number };
      is_admin: { Args: never; Returns: boolean };
      reorder_episodes: { Args: { p_episode_ids: string[]; p_series_id: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database['public'];
export type Tables<T extends keyof (PublicSchema['Tables'] & PublicSchema['Views'])> = (PublicSchema['Tables'] &
  PublicSchema['Views'])[T] extends { Row: infer R }
  ? R
  : never;
export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update'];
