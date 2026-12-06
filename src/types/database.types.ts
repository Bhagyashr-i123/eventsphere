/**
 * EventSphere – Supabase Database Types
 *
 * Hand-generated from supabase/migrations/20261130_init.sql (round 5).
 * Re-generate with: npx supabase gen types typescript --local > src/types/database.types.ts
 * (requires a running local Supabase instance or a connected project)
 *
 * Last schema round: 5
 * Tables : profiles, events, teams, participants, judge_assignments,
 *          evaluations, feedback, announcements, results, audit_logs,
 *          event_admin_assignments, evaluation_corrections
 * Views  : effective_evaluations
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      // ── profiles ────────────────────────────────────────────
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          role: 'super_admin' | 'event_admin' | 'judge' | 'team_leader'
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          role?: 'super_admin' | 'event_admin' | 'judge' | 'team_leader'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          role?: 'super_admin' | 'event_admin' | 'judge' | 'team_leader'
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }

      // ── events ──────────────────────────────────────────────
      events: {
        Row: {
          id: string
          name: string
          description: string | null
          status: 'upcoming' | 'active' | 'judging' | 'completed'
          start_date: string | null
          end_date: string | null
          venue: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          status?: 'upcoming' | 'active' | 'judging' | 'completed'
          start_date?: string | null
          end_date?: string | null
          venue?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          status?: 'upcoming' | 'active' | 'judging' | 'completed'
          start_date?: string | null
          end_date?: string | null
          venue?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'events_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          }
        ]
      }

      // ── teams ───────────────────────────────────────────────
      teams: {
        Row: {
          id: string
          event_id: string
          name: string
          code: string
          leader_name: string | null
          leader_id: string | null
          project_title: string | null
          project_description: string | null
          submission_url: string | null
          status: 'registered' | 'submitted' | 'evaluated' | 'disqualified'
          /** Soft-delete flag. Set true instead of physically deleting. */
          is_deleted: boolean
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          name: string
          code: string
          leader_name?: string | null
          leader_id?: string | null
          project_title?: string | null
          project_description?: string | null
          submission_url?: string | null
          status?: 'registered' | 'submitted' | 'evaluated' | 'disqualified'
          is_deleted?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          name?: string
          code?: string
          leader_name?: string | null
          leader_id?: string | null
          project_title?: string | null
          project_description?: string | null
          submission_url?: string | null
          status?: 'registered' | 'submitted' | 'evaluated' | 'disqualified'
          is_deleted?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'teams_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'teams_leader_id_fkey'
            columns: ['leader_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          }
        ]
      }

      // ── participants ─────────────────────────────────────────
      participants: {
        Row: {
          id: string
          team_id: string
          name: string
          usn: string | null
          email: string
          phone: string | null
          department: string | null
          role_in_team: string | null
          user_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          team_id: string
          name: string
          usn?: string | null
          email: string
          phone?: string | null
          department?: string | null
          role_in_team?: string | null
          user_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          team_id?: string
          name?: string
          usn?: string | null
          email?: string
          phone?: string | null
          department?: string | null
          role_in_team?: string | null
          user_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'participants_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'participants_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          }
        ]
      }

      // ── judge_assignments ────────────────────────────────────
      judge_assignments: {
        Row: {
          judge_id: string
          team_id: string
          event_id: string
          assigned_at: string
        }
        Insert: {
          judge_id: string
          team_id: string
          event_id: string
          assigned_at?: string
        }
        Update: {
          judge_id?: string
          team_id?: string
          event_id?: string
          assigned_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'judge_assignments_judge_id_fkey'
            columns: ['judge_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'judge_assignments_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'judge_assignments_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          }
        ]
      }

      // ── evaluations ─────────────────────────────────────────
      evaluations: {
        Row: {
          id: string
          judge_id: string
          team_id: string
          event_id: string
          score_innovation: number
          score_execution: number
          score_presentation: number
          score_impact: number
          /** Generated column: sum of all four criteria. Read-only. */
          total_score: number
          comments: string | null
          submitted_at: string
        }
        Insert: {
          id?: string
          judge_id: string
          team_id: string
          event_id: string
          score_innovation: number
          score_execution: number
          score_presentation: number
          score_impact: number
          comments?: string | null
          submitted_at?: string
        }
        Update: never  // evaluations are immutable – use evaluation_corrections
        Relationships: [
          {
            foreignKeyName: 'evaluations_judge_id_fkey'
            columns: ['judge_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'evaluations_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'evaluations_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          }
        ]
      }

      // ── feedback ────────────────────────────────────────────
      feedback: {
        Row: {
          id: string
          team_id: string
          event_id: string
          submitted_by: string | null
          rating: number | null
          message: string | null
          created_at: string
        }
        Insert: {
          id?: string
          team_id: string
          event_id: string
          submitted_by?: string | null
          rating?: number | null
          message?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          team_id?: string
          event_id?: string
          submitted_by?: string | null
          rating?: number | null
          message?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'feedback_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'feedback_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'feedback_submitted_by_fkey'
            columns: ['submitted_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          }
        ]
      }

      // ── announcements ────────────────────────────────────────
      announcements: {
        Row: {
          id: string
          event_id: string | null
          title: string
          content: string | null
          important: boolean
          posted_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          event_id?: string | null
          title: string
          content?: string | null
          important?: boolean
          posted_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string | null
          title?: string
          content?: string | null
          important?: boolean
          posted_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'announcements_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'announcements_posted_by_fkey'
            columns: ['posted_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          }
        ]
      }

      // ── results ─────────────────────────────────────────────
      results: {
        Row: {
          id: string
          event_id: string
          team_id: string
          rank: number | null
          average_score: number | null
          status: 'draft' | 'published'
          published_by: string | null
          published_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          team_id: string
          rank?: number | null
          average_score?: number | null
          status?: 'draft' | 'published'
          published_by?: string | null
          published_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          team_id?: string
          rank?: number | null
          average_score?: number | null
          status?: 'draft' | 'published'
          published_by?: string | null
          published_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'results_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'results_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'results_published_by_fkey'
            columns: ['published_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          }
        ]
      }

      // ── audit_logs ──────────────────────────────────────────
      audit_logs: {
        Row: {
          id: string
          user_id: string | null
          action: string
          entity: string | null
          entity_id: string | null
          /**
           * Event context for audit log scoping.
           * Populate for every event-scoped action (score submissions,
           * assignments, result publication, etc.).
           * NULL for global actions (login, role change).
           */
          event_id: string | null
          metadata: Json | null
          ip_address: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          action: string
          entity?: string | null
          entity_id?: string | null
          event_id?: string | null
          metadata?: Json | null
          ip_address?: string | null
          created_at?: string
        }
        Update: never  // audit_logs are append-only
        Relationships: [
          {
            foreignKeyName: 'audit_logs_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'audit_logs_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          }
        ]
      }

      // ── event_admin_assignments ──────────────────────────────
      event_admin_assignments: {
        Row: {
          admin_id: string
          event_id: string
          assigned_at: string
          assigned_by: string | null
        }
        Insert: {
          admin_id: string
          event_id: string
          assigned_at?: string
          assigned_by?: string | null
        }
        Update: {
          admin_id?: string
          event_id?: string
          assigned_at?: string
          assigned_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'event_admin_assignments_admin_id_fkey'
            columns: ['admin_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'event_admin_assignments_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          }
        ]
      }

      // ── evaluation_corrections ───────────────────────────────
      evaluation_corrections: {
        Row: {
          id: string
          evaluation_id: string
          corrected_by: string
          correction_reason: string
          old_score_innovation: number
          old_score_execution: number
          old_score_presentation: number
          old_score_impact: number
          old_comments: string | null
          new_score_innovation: number
          new_score_execution: number
          new_score_presentation: number
          new_score_impact: number
          new_comments: string | null
          corrected_at: string
        }
        Insert: {
          id?: string
          evaluation_id: string
          corrected_by: string
          correction_reason: string
          old_score_innovation: number
          old_score_execution: number
          old_score_presentation: number
          old_score_impact: number
          old_comments?: string | null
          new_score_innovation: number
          new_score_execution: number
          new_score_presentation: number
          new_score_impact: number
          new_comments?: string | null
          corrected_at?: string
        }
        Update: never  // corrections are immutable
        Relationships: [
          {
            foreignKeyName: 'evaluation_corrections_evaluation_id_fkey'
            columns: ['evaluation_id']
            isOneToOne: false
            referencedRelation: 'evaluations'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'evaluation_corrections_corrected_by_fkey'
            columns: ['corrected_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          }
        ]
      }
    }

    Views: {
      // ── effective_evaluations (security_invoker = true) ──────
      // Returns the effective score per evaluation.
      // If a correction exists, effective values come from the latest
      // correction; otherwise they equal the original evaluation values.
      // Judges: see original scores only (no correction rows visible via RLS).
      effective_evaluations: {
        Row: {
          evaluation_id: string
          judge_id: string
          team_id: string
          event_id: string
          submitted_at: string
          // ── original (always present) ──
          orig_score_innovation: number
          orig_score_execution: number
          orig_score_presentation: number
          orig_score_impact: number
          orig_total_score: number
          orig_comments: string | null
          // ── effective (corrected if correction exists) ──
          score_innovation: number
          score_execution: number
          score_presentation: number
          score_impact: number
          total_score: number
          comments: string | null
          // ── correction metadata (null when is_corrected = false) ──
          latest_correction_id: string | null
          corrected_by: string | null
          correction_reason: string | null
          corrected_at: string | null
          is_corrected: boolean
        }
        Relationships: []
      }
    }

    Functions: {
      get_my_role: {
        Args: Record<PropertyKey, never>
        Returns: string | null
      }
      is_admin_for_event: {
        Args: { p_event_id: string }
        Returns: boolean
      }
      is_visible_profile_for_event_admin: {
        Args: { p_profile_id: string }
        /**
         * Returns true when the target profile is visible to the calling event_admin.
         * A profile is visible when it belongs to:
         *   - a judge assigned to any team in one of the caller's events
         *   - a team leader of any team in one of the caller's events
         *   - a participant (with linked user_id) in any team in one of the caller's events
         *
         * Returns false for super_admin, judge, team_leader callers (those roles
         * use dedicated policies instead).  SECURITY DEFINER – no RLS recursion.
         */
        Returns: boolean
      }
      get_effective_total_score: {
        Args: { p_evaluation_id: string }
        /**
         * Returns the total corrected score (0–100) for the given evaluation,
         * or NULL when:
         *   - The caller is unauthenticated
         *   - The caller is a team_leader
         *   - The caller is a judge but NOT the author of this evaluation
         *   - The caller is an event_admin not assigned to the evaluation's event
         *   - The evaluation does not exist
         *
         * Authorization is enforced inside the SECURITY DEFINER plpgsql body;
         * the NULL return must be treated as "access denied" in application code.
         */
        Returns: number | null
      }
      lookup_assigned_team_by_code: {
        Args: { p_code: string }
        Returns: {
          team_id: string
          event_id: string
          event_name: string
          event_status: string
          team_name: string
          team_code: string
          team_status: string
          leader_name: string | null
          project_title: string | null
          project_description: string | null
          submission_url: string | null
          participants: Json
          already_evaluated: boolean
          can_evaluate: boolean
        }[]
      }
      get_judge_assigned_teams: {
        Args: Record<PropertyKey, never>
        Returns: {
          team_id: string
          team_name: string
          team_status: string
          event_id: string
          event_name: string
          event_status: string
          assigned_at: string
          is_evaluated: boolean
          score_innovation: number | null
          score_execution: number | null
          score_presentation: number | null
          score_impact: number | null
          total_score: number | null
          comments: string | null
          submitted_at: string | null
        }[]
      }
      submit_assigned_evaluation: {
        Args: {
          p_code: string
          p_score_innovation: number
          p_score_execution: number
          p_score_presentation: number
          p_score_impact: number
          p_comments?: string | null
        }
        Returns: {
          evaluation_id: string
          team_id: string
          event_id: string
          total_score: number
          submitted_at: string
        }[]
      }
    }

    Enums: {
      // Not using pg enums – using text CHECK constraints instead.
    }

    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// ── Convenience re-exports ──────────────────────────────────────────────────

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (Database['public']['Tables'] & Database['public']['Views'])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions['schema']]['Tables'] &
        Database[PublicTableNameOrOptions['schema']]['Views'])
    : never = never
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions['schema']]['Tables'] &
      Database[PublicTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (Database['public']['Tables'] &
        Database['public']['Views'])
    ? (Database['public']['Tables'] &
        Database['public']['Views'])[PublicTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof Database['public']['Tables']
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions['schema']]['Tables']
    : never = never
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof Database['public']['Tables']
    ? Database['public']['Tables'][PublicTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof Database['public']['Tables']
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions['schema']]['Tables']
    : never = never
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof Database['public']['Tables']
    ? Database['public']['Tables'][PublicTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

// ── Row type aliases (most convenient for component use) ────────────────────

export type Profile               = Tables<'profiles'>
export type Event                 = Tables<'events'>
export type Team                  = Tables<'teams'>
export type Participant           = Tables<'participants'>
export type JudgeAssignment       = Tables<'judge_assignments'>
export type Evaluation            = Tables<'evaluations'>
export type Feedback              = Tables<'feedback'>
export type Announcement          = Tables<'announcements'>
export type Result                = Tables<'results'>
export type AuditLog              = Tables<'audit_logs'>
export type EventAdminAssignment  = Tables<'event_admin_assignments'>
export type EvaluationCorrection  = Tables<'evaluation_corrections'>
export type EffectiveEvaluation   = Tables<'effective_evaluations'>

// ── Role types ──────────────────────────────────────────────────────────────

export type UserRole = Profile['role']
export type EventStatus = Event['status']
export type TeamStatus = Team['status']
export type ResultStatus = Result['status']
