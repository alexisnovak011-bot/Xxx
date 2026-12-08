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
  private: {
    Tables: {
      business_workspace_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          created_by: string
          email: string
          expires_at: string
          id: string
          revoked_at: string | null
          role: string
          token_hash: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          created_by: string
          email: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          role: string
          token_hash: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          created_by?: string
          email?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          role?: string
          token_hash?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      gmail_integrations: {
        Row: {
          access_token_expires_at: string | null
          access_token_secret_id: string | null
          account_email: string | null
          created_at: string
          granted_scopes: string[]
          id: string
          last_error: string | null
          last_sync_at: string | null
          provider: string
          refresh_token_secret_id: string
          status: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          access_token_expires_at?: string | null
          access_token_secret_id?: string | null
          account_email?: string | null
          created_at?: string
          granted_scopes?: string[]
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          provider?: string
          refresh_token_secret_id: string
          status?: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          access_token_expires_at?: string | null
          access_token_secret_id?: string | null
          account_email?: string | null
          created_at?: string
          granted_scopes?: string[]
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          provider?: string
          refresh_token_secret_id?: string
          status?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      gmail_message_analysis: {
        Row: {
          action_items: NonNullable<Json>
          analyzed_at: string
          category: string
          confidence: number | null
          contacts: NonNullable<Json>
          financial_documents: NonNullable<Json>
          gmail_message_id: string
          id: string
          integration_id: string
          model: string
          opportunities: NonNullable<Json>
          priority: string
          risks: NonNullable<Json>
          source_date: string | null
          source_from: string | null
          source_subject: string | null
          summary: string
        }
        ComputedFields: never
        Insert: {
          action_items?: NonNullable<Json>
          analyzed_at?: string
          category?: string
          confidence?: number | null
          contacts?: NonNullable<Json>
          financial_documents?: NonNullable<Json>
          gmail_message_id: string
          id?: string
          integration_id: string
          model?: string
          opportunities?: NonNullable<Json>
          priority?: string
          risks?: NonNullable<Json>
          source_date?: string | null
          source_from?: string | null
          source_subject?: string | null
          summary?: string
        }
        Update: {
          action_items?: NonNullable<Json>
          analyzed_at?: string
          category?: string
          confidence?: number | null
          contacts?: NonNullable<Json>
          financial_documents?: NonNullable<Json>
          gmail_message_id?: string
          id?: string
          integration_id?: string
          model?: string
          opportunities?: NonNullable<Json>
          priority?: string
          risks?: NonNullable<Json>
          source_date?: string | null
          source_from?: string | null
          source_subject?: string | null
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_message_analysis_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "gmail_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_messages: {
        Row: {
          body_text: string | null
          cc_addresses: string[]
          from_address: string | null
          gmail_message_id: string
          id: string
          integration_id: string
          internal_date: string | null
          is_read: boolean | null
          label_ids: string[]
          snippet: string | null
          subject: string | null
          synced_at: string
          thread_id: string | null
          to_addresses: string[]
        }
        ComputedFields: never
        Insert: {
          body_text?: string | null
          cc_addresses?: string[]
          from_address?: string | null
          gmail_message_id: string
          id?: string
          integration_id: string
          internal_date?: string | null
          is_read?: boolean | null
          label_ids?: string[]
          snippet?: string | null
          subject?: string | null
          synced_at?: string
          thread_id?: string | null
          to_addresses?: string[]
        }
        Update: {
          body_text?: string | null
          cc_addresses?: string[]
          from_address?: string | null
          gmail_message_id?: string
          id?: string
          integration_id?: string
          internal_date?: string | null
          is_read?: boolean | null
          label_ids?: string[]
          snippet?: string | null
          subject?: string | null
          synced_at?: string
          thread_id?: string | null
          to_addresses?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "gmail_messages_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "gmail_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_oauth_states: {
        Row: {
          consumed_at: string | null
          created_at: string
          expires_at: string
          state_hash: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          state_hash: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          state_hash?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      gmail_sync_cursors: {
        Row: {
          history_id: string | null
          integration_id: string
          page_token: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          history_id?: string | null
          integration_id: string
          page_token?: string | null
          updated_at?: string
        }
        Update: {
          history_id?: string | null
          integration_id?: string
          page_token?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_sync_cursors_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "gmail_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      provider_usage_monthly: {
        Row: {
          credits_used: number
          hard_limit: number
          month_start: string
          provider: string
          request_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          credits_used?: number
          hard_limit?: number
          month_start: string
          provider: string
          request_count?: number
          updated_at?: string
        }
        Update: {
          credits_used?: number
          hard_limit?: number
          month_start?: string
          provider?: string
          request_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      todoist_integrations: {
        Row: {
          access_token_expires_at: string | null
          access_token_secret_id: string | null
          created_at: string
          granted_scopes: string[]
          id: string
          last_error: string | null
          refresh_token_secret_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token_expires_at?: string | null
          access_token_secret_id?: string | null
          created_at?: string
          granted_scopes?: string[]
          id?: string
          last_error?: string | null
          refresh_token_secret_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token_expires_at?: string | null
          access_token_secret_id?: string | null
          created_at?: string
          granted_scopes?: string[]
          id?: string
          last_error?: string | null
          refresh_token_secret_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      todoist_oauth_clients: {
        Row: {
          client_id_secret_id: string
          client_secret_secret_id: string
          created_at: string
          singleton: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id_secret_id: string
          client_secret_secret_id: string
          created_at?: string
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          client_id_secret_id?: string
          client_secret_secret_id?: string
          created_at?: string
          singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      todoist_oauth_states: {
        Row: {
          consumed_at: string | null
          created_at: string
          expires_at: string
          state_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          state_hash: string
          user_id: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          state_hash?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      enqueue_agent_child_job: {
        Args: {
          p_agent_key: string
          p_idempotency_key: string
          p_objective: string
          p_parent_run_id: string
          p_token: string
          p_workflow_stage: string
        }
        Returns: {
          run_id: string
          run_status: string
          was_existing: boolean
        }[]
      }
      enqueue_agent_job: {
        Args: {
          p_agent_key: string
          p_idempotency_key: string
          p_objective: string
          p_project_id: string
          p_workspace_id: string
        }
        Returns: {
          run_id: string
          run_status: string
          was_existing: boolean
        }[]
      }
      reserve_provider_credit: {
        Args: { p_limit?: number; p_month_start: string; p_provider: string }
        Returns: boolean
      }
      review_task_approval_internal: {
        Args: { p_approval_id: string; p_decision: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      action_approvals: {
        Row: {
          action_type: string
          created_at: string
          description: string
          expires_at: string | null
          id: string
          payload: NonNullable<Json>
          reviewed_at: string | null
          status: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          description: string
          expires_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          reviewed_at?: string | null
          status?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          description?: string
          expires_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          reviewed_at?: string | null
          status?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "action_approvals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      action_logs: {
        Row: {
          action_type: string
          created_at: string
          description: string | null
          id: string
          input_data: NonNullable<Json>
          result_data: NonNullable<Json>
          status: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          description?: string | null
          id?: string
          input_data?: NonNullable<Json>
          result_data?: NonNullable<Json>
          status?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          description?: string | null
          id?: string
          input_data?: NonNullable<Json>
          result_data?: NonNullable<Json>
          status?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "action_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          agent_key: string
          completed_at: string | null
          created_at: string
          delegation_depth: number
          error_message: string | null
          id: string
          idempotency_key: string | null
          input_data: NonNullable<Json>
          model: string | null
          objective: string
          parent_run_id: string | null
          project_id: string | null
          result_data: Json | null
          started_at: string | null
          status: string
          summary: string | null
          updated_at: string
          user_id: string
          workflow_id: string | null
          workflow_stage: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          agent_key: string
          completed_at?: string | null
          created_at?: string
          delegation_depth?: number
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          input_data?: NonNullable<Json>
          model?: string | null
          objective: string
          parent_run_id?: string | null
          project_id?: string | null
          result_data?: Json | null
          started_at?: string | null
          status?: string
          summary?: string | null
          updated_at?: string
          user_id: string
          workflow_id?: string | null
          workflow_stage?: string | null
          workspace_id: string
        }
        Update: {
          agent_key?: string
          completed_at?: string | null
          created_at?: string
          delegation_depth?: number
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          input_data?: NonNullable<Json>
          model?: string | null
          objective?: string
          parent_run_id?: string | null
          project_id?: string | null
          result_data?: Json | null
          started_at?: string | null
          status?: string
          summary?: string | null
          updated_at?: string
          user_id?: string
          workflow_id?: string | null
          workflow_stage?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_parent_workspace_fk"
            columns: ["parent_run_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "agent_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "agent_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "agent_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "agent_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_task_proposal_approvals: {
        Row: {
          approved_at: string
          id: string
          proposal_index: number
          run_id: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          id?: string
          proposal_index: number
          run_id: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          approved_at?: string
          id?: string
          proposal_index?: number
          run_id?: string
          task_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_task_proposal_approvals_run_workspace_fk"
            columns: ["run_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "agent_task_proposal_approvals_task_workspace_fk"
            columns: ["task_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "agent_task_proposal_approvals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_catalog: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          id: string
          item_type: string
          name: string
          project_id: string | null
          sale_price: number | null
          sku: string | null
          status: string
          stock_quantity: number | null
          unit_cost: number | null
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          item_type?: string
          name: string
          project_id?: string | null
          sale_price?: number | null
          sku?: string | null
          status?: string
          stock_quantity?: number | null
          unit_cost?: number | null
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          item_type?: string
          name?: string
          project_id?: string | null
          sale_price?: number | null
          sku?: string | null
          status?: string
          stock_quantity?: number | null
          unit_cost?: number | null
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_catalog_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_catalog_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_catalog_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_catalog_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_competitors: {
        Row: {
          created_at: string
          currency: string
          evidence_status: string
          id: string
          last_checked_at: string | null
          location: string | null
          name: string
          observed_price_max: number | null
          observed_price_min: number | null
          positioning: string | null
          project_id: string | null
          segment: string | null
          source_urls: string[]
          strengths: string[]
          updated_at: string
          user_id: string
          verification_notes: string | null
          weaknesses: string[]
          website: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          evidence_status?: string
          id?: string
          last_checked_at?: string | null
          location?: string | null
          name: string
          observed_price_max?: number | null
          observed_price_min?: number | null
          positioning?: string | null
          project_id?: string | null
          segment?: string | null
          source_urls?: string[]
          strengths?: string[]
          updated_at?: string
          user_id: string
          verification_notes?: string | null
          weaknesses?: string[]
          website?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          evidence_status?: string
          id?: string
          last_checked_at?: string | null
          location?: string | null
          name?: string
          observed_price_max?: number | null
          observed_price_min?: number | null
          positioning?: string | null
          project_id?: string | null
          segment?: string | null
          source_urls?: string[]
          strengths?: string[]
          updated_at?: string
          user_id?: string
          verification_notes?: string | null
          weaknesses?: string[]
          website?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_competitors_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_competitors_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_competitors_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_competitors_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_customers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          project_id: string | null
          source: string | null
          status: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          project_id?: string | null
          source?: string | null
          status?: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          project_id?: string | null
          source?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_customers_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_customers_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_customers_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_customers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_financial_entries: {
        Row: {
          amount: number
          category: string
          created_at: string
          currency: string
          description: string | null
          entry_type: string
          id: string
          occurred_at: string
          order_id: string | null
          payment_id: string | null
          project_id: string | null
          source: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          currency?: string
          description?: string | null
          entry_type: string
          id?: string
          occurred_at?: string
          order_id?: string | null
          payment_id?: string | null
          project_id?: string | null
          source?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          currency?: string
          description?: string | null
          entry_type?: string
          id?: string
          occurred_at?: string
          order_id?: string | null
          payment_id?: string | null
          project_id?: string | null
          source?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_financial_entries_order_workspace_fk"
            columns: ["order_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_order_financial_metrics"
            referencedColumns: ["order_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_financial_entries_order_workspace_fk"
            columns: ["order_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_orders"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_financial_entries_payment_workspace_fk"
            columns: ["payment_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_order_payments"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_financial_entries_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_financial_entries_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_financial_entries_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_financial_entries_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_metric_snapshots: {
        Row: {
          created_at: string
          id: string
          measured_at: string
          metadata: NonNullable<Json>
          metric_key: string
          metric_value: number
          project_id: string | null
          source: string
          unit: string | null
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          measured_at?: string
          metadata?: NonNullable<Json>
          metric_key: string
          metric_value: number
          project_id?: string | null
          source?: string
          unit?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          measured_at?: string
          metadata?: NonNullable<Json>
          metric_key?: string
          metric_value?: number
          project_id?: string | null
          source?: string
          unit?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_metric_snapshots_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_metric_snapshots_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_metric_snapshots_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_metric_snapshots_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_order_items: {
        Row: {
          catalog_item_id: string | null
          created_at: string
          gross_profit: number | null
          id: string
          item_name: string
          line_cost: number | null
          line_total: number
          order_id: string
          quantity: number
          unit_cost: number | null
          unit_price: number
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          created_at?: string
          gross_profit?: never
          id?: string
          item_name: string
          line_cost?: never
          line_total: number
          order_id: string
          quantity: number
          unit_cost?: number | null
          unit_price: number
          user_id: string
          workspace_id: string
        }
        Update: {
          catalog_item_id?: string | null
          created_at?: string
          gross_profit?: never
          id?: string
          item_name?: string
          line_cost?: never
          line_total?: number
          order_id?: string
          quantity?: number
          unit_cost?: number | null
          unit_price?: number
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_order_items_catalog_workspace_fk"
            columns: ["catalog_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_catalog"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_order_items_order_workspace_fk"
            columns: ["order_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_order_financial_metrics"
            referencedColumns: ["order_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_order_items_order_workspace_fk"
            columns: ["order_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_orders"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_order_items_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_order_payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          method: string | null
          notes: string | null
          order_id: string
          paid_at: string
          reference: string | null
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          method?: string | null
          notes?: string | null
          order_id: string
          paid_at?: string
          reference?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          method?: string | null
          notes?: string | null
          order_id?: string
          paid_at?: string
          reference?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_order_payments_order_workspace_fk"
            columns: ["order_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_order_financial_metrics"
            referencedColumns: ["order_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_order_payments_order_workspace_fk"
            columns: ["order_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_orders"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_order_payments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_orders: {
        Row: {
          created_at: string
          currency: string
          customer_id: string | null
          discount: number
          id: string
          notes: string | null
          order_number: string | null
          ordered_at: string
          paid_amount: number
          project_id: string | null
          status: string
          subtotal: number
          total: number
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          customer_id?: string | null
          discount?: number
          id?: string
          notes?: string | null
          order_number?: string | null
          ordered_at?: string
          paid_amount?: number
          project_id?: string | null
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          customer_id?: string | null
          discount?: number
          id?: string
          notes?: string | null
          order_number?: string | null
          ordered_at?: string
          paid_amount?: number
          project_id?: string | null
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_orders_customer_workspace_fk"
            columns: ["customer_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_customers"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_orders_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_orders_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_orders_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_orders_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_plans: {
        Row: {
          baseline_metrics: NonNullable<Json>
          created_at: string
          draft_tasks: NonNullable<Json>
          end_date: string | null
          id: string
          name: string
          objective: string | null
          plan_type: string
          project_id: string | null
          review_notes: string | null
          start_date: string | null
          status: string
          target_metrics: NonNullable<Json>
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          baseline_metrics?: NonNullable<Json>
          created_at?: string
          draft_tasks?: NonNullable<Json>
          end_date?: string | null
          id?: string
          name: string
          objective?: string | null
          plan_type?: string
          project_id?: string | null
          review_notes?: string | null
          start_date?: string | null
          status?: string
          target_metrics?: NonNullable<Json>
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          baseline_metrics?: NonNullable<Json>
          created_at?: string
          draft_tasks?: NonNullable<Json>
          end_date?: string | null
          id?: string
          name?: string
          objective?: string | null
          plan_type?: string
          project_id?: string | null
          review_notes?: string | null
          start_date?: string | null
          status?: string
          target_metrics?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_plans_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_plans_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_plans_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_plans_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_privacy_activities: {
        Row: {
          activity_name: string
          activity_status: string
          created_at: string
          cross_border_transfer_status: string
          data_categories: string[]
          data_subject_categories: string[]
          database_location: string | null
          deletion_procedure: string | null
          evidence: NonNullable<Json>
          id: string
          legal_basis: string | null
          localization_status: string
          notes: string | null
          open_questions: NonNullable<Json>
          operator_role: string
          privacy_policy_status: string
          privacy_policy_url: string | null
          processing_purposes: string[]
          processor_and_recipient_details: NonNullable<Json>
          project_id: string | null
          retention_period: string | null
          reviewed_at: string | null
          rkn_notification_date: string | null
          rkn_notification_reference: string | null
          rkn_notification_status: string
          security_measures: NonNullable<Json>
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          activity_name: string
          activity_status?: string
          created_at?: string
          cross_border_transfer_status?: string
          data_categories?: string[]
          data_subject_categories?: string[]
          database_location?: string | null
          deletion_procedure?: string | null
          evidence?: NonNullable<Json>
          id?: string
          legal_basis?: string | null
          localization_status?: string
          notes?: string | null
          open_questions?: NonNullable<Json>
          operator_role?: string
          privacy_policy_status?: string
          privacy_policy_url?: string | null
          processing_purposes?: string[]
          processor_and_recipient_details?: NonNullable<Json>
          project_id?: string | null
          retention_period?: string | null
          reviewed_at?: string | null
          rkn_notification_date?: string | null
          rkn_notification_reference?: string | null
          rkn_notification_status?: string
          security_measures?: NonNullable<Json>
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          activity_name?: string
          activity_status?: string
          created_at?: string
          cross_border_transfer_status?: string
          data_categories?: string[]
          data_subject_categories?: string[]
          database_location?: string | null
          deletion_procedure?: string | null
          evidence?: NonNullable<Json>
          id?: string
          legal_basis?: string | null
          localization_status?: string
          notes?: string | null
          open_questions?: NonNullable<Json>
          operator_role?: string
          privacy_policy_status?: string
          privacy_policy_url?: string | null
          processing_purposes?: string[]
          processor_and_recipient_details?: NonNullable<Json>
          project_id?: string | null
          retention_period?: string | null
          reviewed_at?: string | null
          rkn_notification_date?: string | null
          rkn_notification_reference?: string | null
          rkn_notification_status?: string
          security_measures?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_privacy_activities_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_privacy_activities_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_privacy_activities_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_privacy_activities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_processes: {
        Row: {
          configuration: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          name: string
          project_id: string | null
          status: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          configuration?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          name: string
          project_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          configuration?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          project_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_processes_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_processes_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_processes_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_processes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_product_compliance: {
        Row: {
          age_group: string | null
          assessed_at: string | null
          catalog_item_id: string | null
          check_results: NonNullable<Json>
          composition_material: string | null
          conformity_status: string
          created_at: string
          evidence: NonNullable<Json>
          id: string
          intended_use: string | null
          legal_basis: NonNullable<Json>
          market_participant_role: string
          marketplace_card_status: string
          marking_status: string
          notes: string | null
          okpd2_code: string | null
          permit_status: string
          product_category: string | null
          product_description: string | null
          product_name: string
          project_id: string | null
          readiness_status: string
          responsible_party_notes: string | null
          supplier_id: string | null
          tnved_code: string | null
          updated_at: string
          user_id: string
          valid_until: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          age_group?: string | null
          assessed_at?: string | null
          catalog_item_id?: string | null
          check_results?: NonNullable<Json>
          composition_material?: string | null
          conformity_status?: string
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          intended_use?: string | null
          legal_basis?: NonNullable<Json>
          market_participant_role?: string
          marketplace_card_status?: string
          marking_status?: string
          notes?: string | null
          okpd2_code?: string | null
          permit_status?: string
          product_category?: string | null
          product_description?: string | null
          product_name: string
          project_id?: string | null
          readiness_status?: string
          responsible_party_notes?: string | null
          supplier_id?: string | null
          tnved_code?: string | null
          updated_at?: string
          user_id: string
          valid_until?: string | null
          workspace_id: string
        }
        Update: {
          age_group?: string | null
          assessed_at?: string | null
          catalog_item_id?: string | null
          check_results?: NonNullable<Json>
          composition_material?: string | null
          conformity_status?: string
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          intended_use?: string | null
          legal_basis?: NonNullable<Json>
          market_participant_role?: string
          marketplace_card_status?: string
          marking_status?: string
          notes?: string | null
          okpd2_code?: string | null
          permit_status?: string
          product_category?: string | null
          product_description?: string | null
          product_name?: string
          project_id?: string | null
          readiness_status?: string
          responsible_party_notes?: string | null
          supplier_id?: string | null
          tnved_code?: string | null
          updated_at?: string
          user_id?: string
          valid_until?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_product_compliance_catalog_workspace_fk"
            columns: ["catalog_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_catalog"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_compliance_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_compliance_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_compliance_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_compliance_supplier_workspace_fk"
            columns: ["supplier_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_suppliers"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_compliance_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_product_research: {
        Row: {
          catalog_item_id: string | null
          category: string | null
          checked_at: string | null
          competition_score: number | null
          created_at: string
          currency: string
          demand_score: number | null
          estimated_unit_cost: number | null
          evidence_status: string
          findings: NonNullable<Json>
          id: string
          market: string | null
          methodology: string | null
          observed_market_price: number | null
          product_name: string
          project_id: string | null
          research_type: string
          risks: NonNullable<Json>
          source_urls: string[]
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          category?: string | null
          checked_at?: string | null
          competition_score?: number | null
          created_at?: string
          currency?: string
          demand_score?: number | null
          estimated_unit_cost?: number | null
          evidence_status?: string
          findings?: NonNullable<Json>
          id?: string
          market?: string | null
          methodology?: string | null
          observed_market_price?: number | null
          product_name: string
          project_id?: string | null
          research_type?: string
          risks?: NonNullable<Json>
          source_urls?: string[]
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          catalog_item_id?: string | null
          category?: string | null
          checked_at?: string | null
          competition_score?: number | null
          created_at?: string
          currency?: string
          demand_score?: number | null
          estimated_unit_cost?: number | null
          evidence_status?: string
          findings?: NonNullable<Json>
          id?: string
          market?: string | null
          methodology?: string | null
          observed_market_price?: number | null
          product_name?: string
          project_id?: string | null
          research_type?: string
          risks?: NonNullable<Json>
          source_urls?: string[]
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_product_research_catalog_workspace_fk"
            columns: ["catalog_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_catalog"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_research_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_research_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_research_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_product_research_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_projects: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          status: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          status?: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          status?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_research_evidence: {
        Row: {
          claim: string
          created_at: string
          created_by: string
          entity_id: string | null
          entity_type: string
          evidence_type: string
          excerpt: string | null
          id: string
          metadata: NonNullable<Json>
          project_id: string | null
          published_at: string | null
          retrieved_at: string
          run_id: string | null
          source_publisher: string | null
          source_title: string | null
          source_url: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          claim: string
          created_at?: string
          created_by: string
          entity_id?: string | null
          entity_type?: string
          evidence_type: string
          excerpt?: string | null
          id?: string
          metadata?: NonNullable<Json>
          project_id?: string | null
          published_at?: string | null
          retrieved_at?: string
          run_id?: string | null
          source_publisher?: string | null
          source_title?: string | null
          source_url: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
          workspace_id: string
        }
        Update: {
          claim?: string
          created_at?: string
          created_by?: string
          entity_id?: string | null
          entity_type?: string
          evidence_type?: string
          excerpt?: string | null
          id?: string
          metadata?: NonNullable<Json>
          project_id?: string | null
          published_at?: string | null
          retrieved_at?: string
          run_id?: string | null
          source_publisher?: string | null
          source_title?: string | null
          source_url?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_research_evidence_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_evidence_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_evidence_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_evidence_run_workspace_fk"
            columns: ["run_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_research_context"
            referencedColumns: ["run_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_evidence_run_workspace_fk"
            columns: ["run_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_research_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_evidence_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_research_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          project_id: string | null
          provider: string | null
          query: string
          requested_by: string
          research_type: string
          result_count: number
          started_at: string | null
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          project_id?: string | null
          provider?: string | null
          query: string
          requested_by: string
          research_type: string
          result_count?: number
          started_at?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          project_id?: string | null
          provider?: string | null
          query?: string
          requested_by?: string
          research_type?: string
          result_count?: number
          started_at?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_research_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_suppliers: {
        Row: {
          category: string | null
          certifications: string[]
          contact_person: string | null
          contract_status: string
          country: string | null
          created_at: string
          delivery_regions: string | null
          direct_to_customer_shipping: boolean | null
          dropshipping_status: string
          email: string | null
          id: string
          inn: string | null
          inventory_sync_method: string | null
          jurisdiction_checked_at: string | null
          jurisdiction_source_url: string | null
          jurisdiction_status: string
          last_verified_at: string | null
          lead_time: string | null
          legal_entity_name: string | null
          manufacturer_type: string | null
          minimum_order_quantity: string | null
          name: string
          notes: string | null
          ogrn: string | null
          payment_terms: string | null
          phone: string | null
          price_terms: string | null
          product_categories: string[]
          product_compliance_status: string
          project_id: string | null
          returns_terms: string | null
          risk_flags: NonNullable<Json>
          sample_order_status: string
          shipping_terms: string | null
          source_urls: string[]
          updated_at: string
          user_id: string
          verification_notes: string | null
          verification_status: string
          website: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          certifications?: string[]
          contact_person?: string | null
          contract_status?: string
          country?: string | null
          created_at?: string
          delivery_regions?: string | null
          direct_to_customer_shipping?: boolean | null
          dropshipping_status?: string
          email?: string | null
          id?: string
          inn?: string | null
          inventory_sync_method?: string | null
          jurisdiction_checked_at?: string | null
          jurisdiction_source_url?: string | null
          jurisdiction_status?: string
          last_verified_at?: string | null
          lead_time?: string | null
          legal_entity_name?: string | null
          manufacturer_type?: string | null
          minimum_order_quantity?: string | null
          name: string
          notes?: string | null
          ogrn?: string | null
          payment_terms?: string | null
          phone?: string | null
          price_terms?: string | null
          product_categories?: string[]
          product_compliance_status?: string
          project_id?: string | null
          returns_terms?: string | null
          risk_flags?: NonNullable<Json>
          sample_order_status?: string
          shipping_terms?: string | null
          source_urls?: string[]
          updated_at?: string
          user_id: string
          verification_notes?: string | null
          verification_status?: string
          website?: string | null
          workspace_id: string
        }
        Update: {
          category?: string | null
          certifications?: string[]
          contact_person?: string | null
          contract_status?: string
          country?: string | null
          created_at?: string
          delivery_regions?: string | null
          direct_to_customer_shipping?: boolean | null
          dropshipping_status?: string
          email?: string | null
          id?: string
          inn?: string | null
          inventory_sync_method?: string | null
          jurisdiction_checked_at?: string | null
          jurisdiction_source_url?: string | null
          jurisdiction_status?: string
          last_verified_at?: string | null
          lead_time?: string | null
          legal_entity_name?: string | null
          manufacturer_type?: string | null
          minimum_order_quantity?: string | null
          name?: string
          notes?: string | null
          ogrn?: string | null
          payment_terms?: string | null
          phone?: string | null
          price_terms?: string | null
          product_categories?: string[]
          product_compliance_status?: string
          project_id?: string | null
          returns_terms?: string | null
          risk_flags?: NonNullable<Json>
          sample_order_status?: string
          shipping_terms?: string | null
          source_urls?: string[]
          updated_at?: string
          user_id?: string
          verification_notes?: string | null
          verification_status?: string
          website?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_suppliers_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_suppliers_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_suppliers_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_suppliers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_tax_scenarios: {
        Row: {
          annual_revenue_estimate: number | null
          assumptions: NonNullable<Json>
          buyer_contract_party: string
          cash_register_status: string
          created_at: string
          deductible_expenses_estimate: number | null
          effective_from: string | null
          effective_to: string | null
          evidence: NonNullable<Json>
          fragmentation_risk: string
          goods_owner: string
          id: string
          marketplace_commission_estimate: number | null
          marketplace_turnover_estimate: number | null
          notes: string | null
          open_questions: NonNullable<Json>
          payment_recipient: string
          professional_reviewed_at: string | null
          professional_reviewer: string | null
          project_id: string | null
          review_status: string
          scenario_name: string
          seller_of_record: string
          tax_base_model: string
          tax_rate_percent: number | null
          tax_regime: string | null
          tax_regime_status: string
          taxable_income_basis: string | null
          transaction_model: string
          updated_at: string
          user_id: string
          vat_rate_percent: number | null
          vat_status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          annual_revenue_estimate?: number | null
          assumptions?: NonNullable<Json>
          buyer_contract_party?: string
          cash_register_status?: string
          created_at?: string
          deductible_expenses_estimate?: number | null
          effective_from?: string | null
          effective_to?: string | null
          evidence?: NonNullable<Json>
          fragmentation_risk?: string
          goods_owner?: string
          id?: string
          marketplace_commission_estimate?: number | null
          marketplace_turnover_estimate?: number | null
          notes?: string | null
          open_questions?: NonNullable<Json>
          payment_recipient?: string
          professional_reviewed_at?: string | null
          professional_reviewer?: string | null
          project_id?: string | null
          review_status?: string
          scenario_name?: string
          seller_of_record?: string
          tax_base_model?: string
          tax_rate_percent?: number | null
          tax_regime?: string | null
          tax_regime_status?: string
          taxable_income_basis?: string | null
          transaction_model?: string
          updated_at?: string
          user_id: string
          vat_rate_percent?: number | null
          vat_status?: string
          workspace_id: string
        }
        Update: {
          annual_revenue_estimate?: number | null
          assumptions?: NonNullable<Json>
          buyer_contract_party?: string
          cash_register_status?: string
          created_at?: string
          deductible_expenses_estimate?: number | null
          effective_from?: string | null
          effective_to?: string | null
          evidence?: NonNullable<Json>
          fragmentation_risk?: string
          goods_owner?: string
          id?: string
          marketplace_commission_estimate?: number | null
          marketplace_turnover_estimate?: number | null
          notes?: string | null
          open_questions?: NonNullable<Json>
          payment_recipient?: string
          professional_reviewed_at?: string | null
          professional_reviewer?: string | null
          project_id?: string | null
          review_status?: string
          scenario_name?: string
          seller_of_record?: string
          tax_base_model?: string
          tax_rate_percent?: number | null
          tax_regime?: string | null
          tax_regime_status?: string
          taxable_income_basis?: string | null
          transaction_model?: string
          updated_at?: string
          user_id?: string
          vat_rate_percent?: number | null
          vat_status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_tax_scenarios_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_tax_scenarios_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_tax_scenarios_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_tax_scenarios_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_unit_economics: {
        Row: {
          advertising_cost_per_order: number | null
          assumptions: NonNullable<Json>
          catalog_item_id: string | null
          created_at: string
          currency: string
          evidence_checked_at: string | null
          evidence_urls: string[]
          expected_monthly_orders: number | null
          fixed_monthly_costs: number | null
          fulfillment_cost: number | null
          id: string
          marketplace_commission_percent: number | null
          other_variable_cost: number | null
          packaging_cost: number | null
          payment_fee_percent: number | null
          project_id: string | null
          return_reserve_percent: number | null
          sale_price: number | null
          sales_channel: string | null
          scenario_name: string
          scenario_status: string
          supplier_delivery_cost: number | null
          supplier_id: string | null
          supplier_unit_cost: number | null
          tax_basis: string
          tax_rate_percent: number | null
          unknown_costs: string[]
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          advertising_cost_per_order?: number | null
          assumptions?: NonNullable<Json>
          catalog_item_id?: string | null
          created_at?: string
          currency?: string
          evidence_checked_at?: string | null
          evidence_urls?: string[]
          expected_monthly_orders?: number | null
          fixed_monthly_costs?: number | null
          fulfillment_cost?: number | null
          id?: string
          marketplace_commission_percent?: number | null
          other_variable_cost?: number | null
          packaging_cost?: number | null
          payment_fee_percent?: number | null
          project_id?: string | null
          return_reserve_percent?: number | null
          sale_price?: number | null
          sales_channel?: string | null
          scenario_name?: string
          scenario_status?: string
          supplier_delivery_cost?: number | null
          supplier_id?: string | null
          supplier_unit_cost?: number | null
          tax_basis?: string
          tax_rate_percent?: number | null
          unknown_costs?: string[]
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          advertising_cost_per_order?: number | null
          assumptions?: NonNullable<Json>
          catalog_item_id?: string | null
          created_at?: string
          currency?: string
          evidence_checked_at?: string | null
          evidence_urls?: string[]
          expected_monthly_orders?: number | null
          fixed_monthly_costs?: number | null
          fulfillment_cost?: number | null
          id?: string
          marketplace_commission_percent?: number | null
          other_variable_cost?: number | null
          packaging_cost?: number | null
          payment_fee_percent?: number | null
          project_id?: string | null
          return_reserve_percent?: number | null
          sale_price?: number | null
          sales_channel?: string | null
          scenario_name?: string
          scenario_status?: string
          supplier_delivery_cost?: number | null
          supplier_id?: string | null
          supplier_unit_cost?: number | null
          tax_basis?: string
          tax_rate_percent?: number | null
          unknown_costs?: string[]
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_unit_economics_catalog_workspace_fk"
            columns: ["catalog_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_catalog"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_supplier_workspace_fk"
            columns: ["supplier_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_suppliers"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_workspace_members: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_workspace_profiles: {
        Row: {
          additional_context: string | null
          business_description: string | null
          business_model: string | null
          business_name: string | null
          business_stage: string | null
          business_type: string | null
          created_at: string
          currency: string
          financial_goals: NonNullable<Json>
          growth_horizon: string | null
          market_country: string | null
          operating_region: string | null
          product_categories: string[]
          profile_completed: boolean
          sales_channels: string[]
          service_categories: string[]
          starting_budget: number | null
          supplier_preferences: string | null
          target_audience: string | null
          technology_stack: string[]
          updated_at: string
          value_proposition: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          additional_context?: string | null
          business_description?: string | null
          business_model?: string | null
          business_name?: string | null
          business_stage?: string | null
          business_type?: string | null
          created_at?: string
          currency?: string
          financial_goals?: NonNullable<Json>
          growth_horizon?: string | null
          market_country?: string | null
          operating_region?: string | null
          product_categories?: string[]
          profile_completed?: boolean
          sales_channels?: string[]
          service_categories?: string[]
          starting_budget?: number | null
          supplier_preferences?: string | null
          target_audience?: string | null
          technology_stack?: string[]
          updated_at?: string
          value_proposition?: string | null
          workspace_id: string
        }
        Update: {
          additional_context?: string | null
          business_description?: string | null
          business_model?: string | null
          business_name?: string | null
          business_stage?: string | null
          business_type?: string | null
          created_at?: string
          currency?: string
          financial_goals?: NonNullable<Json>
          growth_horizon?: string | null
          market_country?: string | null
          operating_region?: string | null
          product_categories?: string[]
          profile_completed?: boolean
          sales_channels?: string[]
          service_categories?: string[]
          starting_budget?: number | null
          supplier_preferences?: string | null
          target_audience?: string | null
          technology_stack?: string[]
          updated_at?: string
          value_proposition?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_workspace_profiles_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_workspaces: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_user_id: string
          plan_code: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string
          owner_user_id: string
          plan_code?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_user_id?: string
          plan_code?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
          workspace_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_action_candidates: {
        Row: {
          analysis_id: string
          candidate_type: string
          confidence: number | null
          created_at: string
          created_customer_id: string | null
          created_task_id: string | null
          details: string
          gmail_message_id: string
          id: string
          integration_id: string
          promoted_at: string | null
          raw_candidate: NonNullable<Json>
          reviewed_at: string | null
          source_date: string | null
          source_from: string | null
          source_subject: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_id: string
          candidate_type: string
          confidence?: number | null
          created_at?: string
          created_customer_id?: string | null
          created_task_id?: string | null
          details?: string
          gmail_message_id: string
          id?: string
          integration_id: string
          promoted_at?: string | null
          raw_candidate?: NonNullable<Json>
          reviewed_at?: string | null
          source_date?: string | null
          source_from?: string | null
          source_subject?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          analysis_id?: string
          candidate_type?: string
          confidence?: number | null
          created_at?: string
          created_customer_id?: string | null
          created_task_id?: string | null
          details?: string
          gmail_message_id?: string
          id?: string
          integration_id?: string
          promoted_at?: string | null
          raw_candidate?: NonNullable<Json>
          reviewed_at?: string | null
          source_date?: string | null
          source_from?: string | null
          source_subject?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_action_candidates_customer_workspace_fk"
            columns: ["created_customer_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_customers"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "gmail_action_candidates_task_workspace_fk"
            columns: ["created_task_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "gmail_action_candidates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      memories: {
        Row: {
          content: string
          content_hash: string | null
          created_at: string
          id: string
          importance: number
          memory_status: string
          memory_type: string
          review_reason: string | null
          source: string | null
          superseded_at: string | null
          superseded_by: string | null
          tags: string[]
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          content_hash?: never
          created_at?: string
          id?: string
          importance?: number
          memory_status?: string
          memory_type?: string
          review_reason?: string | null
          source?: string | null
          superseded_at?: string | null
          superseded_by?: string | null
          tags?: string[]
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          content?: string
          content_hash?: never
          created_at?: string
          id?: string
          importance?: number
          memory_status?: string
          memory_type?: string
          review_reason?: string | null
          source?: string | null
          superseded_at?: string | null
          superseded_by?: string | null
          tags?: string[]
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "memories_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_chunk_embeddings: {
        Row: {
          created_at: string
          embedding: string
          id: string
          memory_chunk_id: string
          model_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          embedding: string
          id?: string
          memory_chunk_id: string
          model_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          embedding?: string
          id?: string
          memory_chunk_id?: string
          model_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_chunk_embeddings_memory_chunk_id_fkey"
            columns: ["memory_chunk_id"]
            isOneToOne: false
            referencedRelation: "memory_chunks"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_chunks: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          id: string
          memory_id: string
          search_vector: unknown
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          content: string
          created_at?: string
          id?: string
          memory_id: string
          search_vector?: never
          user_id: string
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          id?: string
          memory_id?: string
          search_vector?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_chunks_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_delete_confirmations: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          memory_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          memory_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          memory_id?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          approval_required: boolean
          category: string | null
          completed_at: string | null
          created_at: string
          currency: string
          description: string | null
          due_at: string | null
          estimated_cost: number | null
          evidence: NonNullable<Json>
          expected_result: string | null
          external_action: boolean
          id: string
          kpi: NonNullable<Json>
          plan_day: number | null
          plan_id: string | null
          priority: string
          project_id: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approval_required?: boolean
          category?: string | null
          completed_at?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          due_at?: string | null
          estimated_cost?: number | null
          evidence?: NonNullable<Json>
          expected_result?: string | null
          external_action?: boolean
          id?: string
          kpi?: NonNullable<Json>
          plan_day?: number | null
          plan_id?: string | null
          priority?: string
          project_id?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          approval_required?: boolean
          category?: string | null
          completed_at?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          due_at?: string | null
          estimated_cost?: number | null
          evidence?: NonNullable<Json>
          expected_result?: string | null
          external_action?: boolean
          id?: string
          kpi?: NonNullable<Json>
          plan_day?: number | null
          plan_id?: string | null
          priority?: string
          project_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_plan_workspace_fk"
            columns: ["plan_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_plan_execution_metrics"
            referencedColumns: ["plan_id", "workspace_id"]
          },
          {
            foreignKeyName: "tasks_plan_workspace_fk"
            columns: ["plan_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_plans"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "tasks_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "tasks_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "tasks_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          autonomy_mode: string
          created_at: string
          require_approval_for_external_actions: boolean
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          autonomy_mode?: string
          created_at?: string
          require_approval_for_external_actions?: boolean
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          autonomy_mode?: string
          created_at?: string
          require_approval_for_external_actions?: boolean
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workspace_state: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          revision: number
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          revision?: number
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          revision?: number
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_state_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      business_order_financial_metrics: {
        Row: {
          cost_complete: boolean | null
          currency: string | null
          discount: number | null
          gross_profit: number | null
          item_count: number | null
          known_cost_total: number | null
          order_id: string | null
          order_number: string | null
          ordered_at: string | null
          paid_amount: number | null
          project_id: string | null
          receivable: number | null
          status: string | null
          subtotal: number | null
          total: number | null
          user_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_orders_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_orders_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_orders_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_orders_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_plan_execution_metrics: {
        Row: {
          awaiting_approval_tasks: number | null
          blocked_tasks: number | null
          completed_tasks: number | null
          completion_percent: number | null
          due_next_7_days: number | null
          end_date: string | null
          estimated_cost_by_currency: Json | null
          open_tasks: number | null
          overdue_tasks: number | null
          plan_id: string | null
          plan_name: string | null
          plan_status: string | null
          plan_type: string | null
          project_id: string | null
          start_date: string | null
          total_tasks: number | null
          updated_at: string | null
          user_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_plans_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_plans_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_plans_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_plans_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_project_health: {
        Row: {
          active_scope_tasks: number | null
          alerts: Json | null
          awaiting_approval_tasks: number | null
          blocked_tasks: number | null
          completed_last_30_days: number | null
          completed_last_7_days: number | null
          completed_tasks: number | null
          completion_rate_percent: number | null
          due_next_7_days: number | null
          evaluated_at: string | null
          health_status: string | null
          in_progress_tasks: number | null
          overdue_tasks: number | null
          pending_tasks: number | null
          planned_cost_by_currency: Json | null
          project_id: string | null
          project_name: string | null
          project_status: string | null
          total_tasks: number | null
          user_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_project_kpis: {
        Row: {
          active_scope_tasks: number | null
          awaiting_approval_tasks: number | null
          blocked_tasks: number | null
          completed_last_30_days: number | null
          completed_last_7_days: number | null
          completed_tasks: number | null
          completion_rate_percent: number | null
          due_next_7_days: number | null
          in_progress_tasks: number | null
          overdue_tasks: number | null
          pending_tasks: number | null
          planned_cost_by_currency: Json | null
          project_id: string | null
          project_name: string | null
          project_status: string | null
          total_tasks: number | null
          user_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_research_context: {
        Row: {
          claim: string | null
          completed_at: string | null
          created_at: string | null
          entity_type: string | null
          evidence_id: string | null
          evidence_type: string | null
          excerpt: string | null
          metadata: Json | null
          project_id: string | null
          provider: string | null
          published_at: string | null
          query: string | null
          research_type: string | null
          result_count: number | null
          retrieved_at: string | null
          run_id: string | null
          run_status: string | null
          source_publisher: string | null
          source_title: string | null
          source_url: string | null
          verification_status: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_research_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_runs_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_research_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_unit_economics_calculated: {
        Row: {
          advertising_cost_per_order: number | null
          assumptions: Json | null
          break_even_orders_per_month: number | null
          calculation_complete: boolean | null
          catalog_item_id: string | null
          contribution_before_tax: number | null
          created_at: string | null
          currency: string | null
          estimated_monthly_profit: number | null
          estimated_net_margin_percent: number | null
          estimated_net_profit_per_order: number | null
          estimated_tax_per_order: number | null
          evidence_checked_at: string | null
          evidence_urls: string[] | null
          expected_monthly_orders: number | null
          fixed_monthly_costs: number | null
          fulfillment_cost: number | null
          id: string | null
          inputs_complete: boolean | null
          marketplace_commission_percent: number | null
          other_variable_cost: number | null
          packaging_cost: number | null
          payment_fee_percent: number | null
          project_id: string | null
          return_reserve_percent: number | null
          sale_price: number | null
          sales_channel: string | null
          scenario_name: string | null
          scenario_status: string | null
          supplier_delivery_cost: number | null
          supplier_id: string | null
          supplier_unit_cost: number | null
          tax_basis: string | null
          tax_rate_percent: number | null
          unknown_costs: string[] | null
          updated_at: string | null
          user_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_unit_economics_catalog_workspace_fk"
            columns: ["catalog_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_catalog"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_project_kpis"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_supplier_workspace_fk"
            columns: ["supplier_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_suppliers"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_unit_economics_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "business_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_health_summary: {
        Row: {
          active_records: number | null
          last_updated_at: string | null
          long_active_records: number | null
          review_records: number | null
          superseded_records: number | null
          total_records: number | null
          user_id: string | null
          very_long_active_records: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      approve_agent_task_proposal: {
        Args: { p_proposal_index: number; p_run_id: string }
        Returns: Json
      }
      approve_business_plan: { Args: { p_plan_id: string }; Returns: Json }
      create_business_order_in_workspace: {
        Args: {
          p_customer_id: string
          p_discount: number
          p_items: Json
          p_notes: string
          p_order_number: string
          p_project_id?: string
          p_status: string
          p_workspace_id: string
        }
        Returns: string
      }
      create_business_order_with_items: {
        Args: {
          p_customer_id: string
          p_discount: number
          p_items: Json
          p_notes: string
          p_order_number: string
          p_project_id?: string
          p_status: string
        }
        Returns: string
      }
      create_business_workspace: {
        Args: { p_business_name?: string; p_name: string }
        Returns: string
      }
      enqueue_agent_job: {
        Args: {
          p_agent_key: string
          p_idempotency_key: string
          p_objective: string
          p_project_id: string
          p_workspace_id: string
        }
        Returns: {
          run_id: string
          run_status: string
          was_existing: boolean
        }[]
      }
      has_workspace_role: {
        Args: { p_roles: string[]; p_workspace_id: string }
        Returns: boolean
      }
      jarvis_begin_agent_provider_call: {
        Args: { p_run_id: string; p_token: string }
        Returns: boolean
      }
      jarvis_claim_agent_job: {
        Args: { p_token: string }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      jarvis_confirm_memory_deletion: {
        Args: { p_confirmation_token: string }
        Returns: Json
      }
      jarvis_delete_memory: {
        Args: { p_confirm?: boolean; p_memory_id: string }
        Returns: Json
      }
      jarvis_enqueue_agent_child_job: {
        Args: {
          p_agent_key: string
          p_idempotency_key: string
          p_objective: string
          p_parent_run_id: string
          p_token: string
          p_workflow_stage: string
        }
        Returns: {
          run_id: string
          run_status: string
          was_existing: boolean
        }[]
      }
      jarvis_finish_agent_job: {
        Args: {
          p_error?: string
          p_msg_id: number
          p_success: boolean
          p_token: string
        }
        Returns: Json
      }
      jarvis_list_unindexed_memory_chunks_for_worker: {
        Args: { p_limit?: number; p_token: string }
        Returns: {
          content: string
          memory_chunk_id: string
          user_id: string
        }[]
      }
      jarvis_request_memory_deletion: {
        Args: { p_memory_id: string }
        Returns: Json
      }
      jarvis_save_memory_chunk_embedding_for_worker: {
        Args: {
          p_embedding: string
          p_memory_chunk_id: string
          p_model_id: string
          p_token: string
          p_user_id: string
        }
        Returns: boolean
      }
      jarvis_validate_agent_worker_token: {
        Args: { p_token: string }
        Returns: boolean
      }
      list_memory_chunks_for_embedding: {
        Args: { p_limit?: number }
        Returns: {
          content: string
          memory_chunk_id: string
        }[]
      }
      reserve_provider_credit: {
        Args: { p_limit?: number; p_month_start: string; p_provider: string }
        Returns: boolean
      }
      review_task_approval: {
        Args: { p_approval_id: string; p_decision: string }
        Returns: Json
      }
      save_memory_chunk_embedding: {
        Args: {
          p_embedding: string
          p_memory_chunk_id: string
          p_model_id: string
        }
        Returns: boolean
      }
      save_workspace_state: {
        Args: { p_data: Json; p_expected_revision: number }
        Returns: {
          current_revision: number
          saved: boolean
          saved_at: string
        }[]
      }
      save_workspace_state_for_workspace: {
        Args: {
          p_data: Json
          p_expected_revision: number
          p_workspace_id: string
        }
        Returns: {
          current_revision: number
          saved: boolean
          saved_at: string
        }[]
      }
      search_memory_chunks: {
        Args: { p_limit?: number; p_query: string; p_workspace_id?: string }
        Returns: {
          chunk_index: number
          content: string
          memory_id: string
          memory_type: string
          rank: number
        }[]
      }
      search_memory_chunks_semantic: {
        Args: {
          p_limit?: number
          p_model_id: string
          p_query_embedding: string
          p_workspace_id?: string
        }
        Returns: {
          chunk_index: number
          content: string
          memory_id: string
          memory_type: string
          similarity: number
        }[]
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
  private: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
