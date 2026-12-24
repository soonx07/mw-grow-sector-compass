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
      admin_action_log: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          details: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          details: string
          id?: string
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          details?: string
          id?: string
        }
        Relationships: []
      }
      admin_action_pin: {
        Row: {
          id: boolean
          pin_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          pin_hash: string
          updated_at?: string
        }
        Update: {
          id?: boolean
          pin_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_invites: {
        Row: {
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      brokerage_levels: {
        Row: {
          level: number
          percent: number
        }
        ComputedFields: never
        Insert: {
          level: number
          percent: number
        }
        Update: {
          level?: number
          percent?: number
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          company: string | null
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string | null
          sector: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone?: string | null
          sector?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string | null
          sector?: string | null
        }
        Relationships: []
      }
      income_claims: {
        Row: {
          admin_note: string | null
          claim_ref: string
          claimed_at: string | null
          closing_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          deduction_amount: number | null
          deduction_pct: number | null
          description: string
          id: string
          income_type: string
          lines_count: number
          net_amount: number | null
          status: string
          total_amount: number
          user_id: string
          wallet_txn_ref: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          claim_ref?: string
          claimed_at?: string | null
          closing_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          deduction_amount?: number | null
          deduction_pct?: number | null
          description: string
          id?: string
          income_type: string
          lines_count: number
          net_amount?: number | null
          status?: string
          total_amount: number
          user_id: string
          wallet_txn_ref?: string | null
        }
        Update: {
          admin_note?: string | null
          claim_ref?: string
          claimed_at?: string | null
          closing_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          deduction_amount?: number | null
          deduction_pct?: number | null
          description?: string
          id?: string
          income_type?: string
          lines_count?: number
          net_amount?: number | null
          status?: string
          total_amount?: number
          user_id?: string
          wallet_txn_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "income_claims_closing_id_fkey"
            columns: ["closing_id"]
            isOneToOne: false
            referencedRelation: "income_closings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "income_claims_income_type_fkey"
            columns: ["income_type"]
            isOneToOne: false
            referencedRelation: "income_types"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "income_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      income_closings: {
        Row: {
          closing_ref: string
          frequency: string
          id: string
          income_type: string
          period_key: string
          period_label: string
          run_at: string
          run_by: string | null
          total_income: number
          total_users: number
        }
        ComputedFields: never
        Insert: {
          closing_ref?: string
          frequency: string
          id?: string
          income_type: string
          period_key: string
          period_label: string
          run_at?: string
          run_by?: string | null
          total_income?: number
          total_users?: number
        }
        Update: {
          closing_ref?: string
          frequency?: string
          id?: string
          income_type?: string
          period_key?: string
          period_label?: string
          run_at?: string
          run_by?: string | null
          total_income?: number
          total_users?: number
        }
        Relationships: [
          {
            foreignKeyName: "income_closings_income_type_fkey"
            columns: ["income_type"]
            isOneToOne: false
            referencedRelation: "income_types"
            referencedColumns: ["code"]
          },
        ]
      }
      income_lines: {
        Row: {
          amount: number
          brokerage_closing_id: string | null
          claim_id: string | null
          closing_id: string
          created_at: string
          description: string
          id: string
          income_type: string
          investment_id: string | null
          level: number | null
          month_no: number | null
          source_line_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          brokerage_closing_id?: string | null
          claim_id?: string | null
          closing_id: string
          created_at?: string
          description: string
          id?: string
          income_type: string
          investment_id?: string | null
          level?: number | null
          month_no?: number | null
          source_line_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          brokerage_closing_id?: string | null
          claim_id?: string | null
          closing_id?: string
          created_at?: string
          description?: string
          id?: string
          income_type?: string
          investment_id?: string | null
          level?: number | null
          month_no?: number | null
          source_line_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "income_lines_brokerage_closing_id_fkey"
            columns: ["brokerage_closing_id"]
            isOneToOne: false
            referencedRelation: "income_closings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "income_lines_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "income_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "income_lines_closing_id_fkey"
            columns: ["closing_id"]
            isOneToOne: false
            referencedRelation: "income_closings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "income_lines_income_type_fkey"
            columns: ["income_type"]
            isOneToOne: false
            referencedRelation: "income_types"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "income_lines_investment_id_fkey"
            columns: ["investment_id"]
            isOneToOne: false
            referencedRelation: "investments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "income_lines_source_line_id_fkey"
            columns: ["source_line_id"]
            isOneToOne: false
            referencedRelation: "income_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "income_lines_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      income_types: {
        Row: {
          auto_run: boolean
          closing_day: number
          closing_time: string
          code: string
          deduction_pct: number
          frequency: string
          name: string
          one_time_at: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_run?: boolean
          closing_day?: number
          closing_time?: string
          code: string
          deduction_pct?: number
          frequency?: string
          name: string
          one_time_at?: string | null
          sort_order: number
          updated_at?: string
        }
        Update: {
          auto_run?: boolean
          closing_day?: number
          closing_time?: string
          code?: string
          deduction_pct?: number
          frequency?: string
          name?: string
          one_time_at?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      investments: {
        Row: {
          account: string
          accrual_start: string
          amount: number
          created_at: string
          currency: string
          id: string
          payment_id: string
          source: string
          txn_ref: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account: string
          accrual_start?: string
          amount: number
          created_at?: string
          currency?: string
          id?: string
          payment_id: string
          source: string
          txn_ref?: string
          user_id: string
        }
        Update: {
          account?: string
          accrual_start?: string
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          payment_id?: string
          source?: string
          txn_ref?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investments_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payment_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "investments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          details: string
          enabled: boolean
          method: string
          pay_to: string
          qr_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          details?: string
          enabled?: boolean
          method: string
          pay_to?: string
          qr_path?: string | null
          updated_at?: string
        }
        Update: {
          details?: string
          enabled?: boolean
          method?: string
          pay_to?: string
          qr_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      payment_requests: {
        Row: {
          account: string | null
          admin_note: string | null
          amount: number
          created_at: string
          currency: string
          decided_at: string | null
          decided_by: string | null
          id: string
          kind: string
          method: string | null
          paid_amount: number | null
          paid_currency: string | null
          payment_reference: string
          status: string
          txn_ref: string
          usd_inr_rate: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account?: string | null
          admin_note?: string | null
          amount: number
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          kind: string
          method?: string | null
          paid_amount?: number | null
          paid_currency?: string | null
          payment_reference: string
          status?: string
          txn_ref?: string
          usd_inr_rate?: number | null
          user_id: string
        }
        Update: {
          account?: string | null
          admin_note?: string | null
          amount?: number
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          kind?: string
          method?: string | null
          paid_amount?: number | null
          paid_currency?: string | null
          payment_reference?: string
          status?: string
          txn_ref?: string
          usd_inr_rate?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_settings: {
        Row: {
          activation_amount: number
          activation_long: number
          activation_short: number
          id: boolean
          payment_instructions: string
          payouts_live: boolean
          roi_cycle_days: number
          roi_first_payout_days: number
          short_roi_monthly_pct: number
          topup_min: number
          topup_step: number
          updated_at: string
          usd_inr_rate: number
          withdrawal_charge_pct: number
        }
        ComputedFields: never
        Insert: {
          activation_amount?: number
          activation_long?: number
          activation_short?: number
          id?: boolean
          payment_instructions?: string
          payouts_live?: boolean
          roi_cycle_days?: number
          roi_first_payout_days?: number
          short_roi_monthly_pct?: number
          topup_min?: number
          topup_step?: number
          updated_at?: string
          usd_inr_rate?: number
          withdrawal_charge_pct?: number
        }
        Update: {
          activation_amount?: number
          activation_long?: number
          activation_short?: number
          id?: boolean
          payment_instructions?: string
          payouts_live?: boolean
          roi_cycle_days?: number
          roi_first_payout_days?: number
          short_roi_monthly_pct?: number
          topup_min?: number
          topup_step?: number
          updated_at?: string
          usd_inr_rate?: number
          withdrawal_charge_pct?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          activated_at: string | null
          blocked_at: string | null
          created_at: string
          full_name: string
          id: string
          is_leader: boolean
          member_id: string
          mobile: string
          sponsor_id: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          blocked_at?: string | null
          created_at?: string
          full_name: string
          id: string
          is_leader?: boolean
          member_id?: string
          mobile: string
          sponsor_id?: string | null
        }
        Update: {
          activated_at?: string | null
          blocked_at?: string | null
          created_at?: string
          full_name?: string
          id?: string
          is_leader?: boolean
          member_id?: string
          mobile?: string
          sponsor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_sponsor_id_fkey"
            columns: ["sponsor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_milestones: {
        Row: {
          active: boolean
          clients: number
          id: string
          kind: string
          title: string | null
          volume_inr: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          clients: number
          id?: string
          kind: string
          title?: string | null
          volume_inr?: number | null
        }
        Update: {
          active?: boolean
          clients?: number
          id?: string
          kind?: string
          title?: string | null
          volume_inr?: number | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          color_accent: string | null
          color_highlight: string | null
          color_main: string | null
          id: boolean
          logo_path: string | null
          member_id_prefix: string
          meta_description: string
          news_enabled: boolean
          news_text: string
          one_mobile_one_id: boolean
          popup_enabled: boolean
          popup_image_path: string | null
          popup_note: string
          popup_on_dashboard: boolean
          popup_on_home: boolean
          registration_open: boolean
          site_blocked: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color_accent?: string | null
          color_highlight?: string | null
          color_main?: string | null
          id?: boolean
          logo_path?: string | null
          member_id_prefix?: string
          meta_description?: string
          news_enabled?: boolean
          news_text?: string
          one_mobile_one_id?: boolean
          popup_enabled?: boolean
          popup_image_path?: string | null
          popup_note?: string
          popup_on_dashboard?: boolean
          popup_on_home?: boolean
          registration_open?: boolean
          site_blocked?: boolean
          updated_at?: string
        }
        Update: {
          color_accent?: string | null
          color_highlight?: string | null
          color_main?: string | null
          id?: boolean
          logo_path?: string | null
          member_id_prefix?: string
          meta_description?: string
          news_enabled?: boolean
          news_text?: string
          one_mobile_one_id?: boolean
          popup_enabled?: boolean
          popup_image_path?: string | null
          popup_note?: string
          popup_on_dashboard?: boolean
          popup_on_home?: boolean
          registration_open?: boolean
          site_blocked?: boolean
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
      wallet_entries: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          txn_ref: string
          user_id: string
          withdrawal_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          txn_ref?: string
          user_id: string
          withdrawal_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          txn_ref?: string
          user_id?: string
          withdrawal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_entries_withdrawal_id_fkey"
            columns: ["withdrawal_id"]
            isOneToOne: false
            referencedRelation: "withdrawal_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      withdrawal_requests: {
        Row: {
          admin_note: string | null
          amount: number
          charge_amount: number
          charge_pct: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          method: string
          net_amount: number
          payout_amount: number
          payout_currency: string
          payout_details: string
          payout_reference: string | null
          status: string
          txn_ref: string
          usd_inr_rate: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          charge_amount: number
          charge_pct: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          method: string
          net_amount: number
          payout_amount: number
          payout_currency: string
          payout_details: string
          payout_reference?: string | null
          status?: string
          txn_ref?: string
          usd_inr_rate: number
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          charge_amount?: number
          charge_pct?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          method?: string
          net_amount?: number
          payout_amount?: number
          payout_currency?: string
          payout_details?: string
          payout_reference?: string | null
          status?: string
          txn_ref?: string
          usd_inr_rate?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdrawal_requests_user_id_fkey"
            columns: ["user_id"]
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
      admin_activate_member: {
        Args: { p_member_id: string; p_pin: string }
        Returns: undefined
      }
      admin_adjust_wallet: {
        Args: {
          p_amount: number
          p_member_id: string
          p_note: string
          p_pin: string
        }
        Returns: string
      }
      admin_check_pin: { Args: { p_pin: string }; Returns: boolean }
      admin_credit_wallet: {
        Args: { p_amount: number; p_member_id: string; p_note: string }
        Returns: string
      }
      admin_decide_payment: {
        Args: { p_approve: boolean; p_id: string; p_note?: string }
        Returns: undefined
      }
      admin_decide_withdrawal: {
        Args: {
          p_approve: boolean
          p_id: string
          p_note?: string
          p_reference?: string
        }
        Returns: undefined
      }
      admin_guard: { Args: { p_pin: string }; Returns: string }
      admin_income_closings: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_list_members: {
        Args: { p_offset?: number; p_search?: string }
        Returns: Json
      }
      admin_member_for_action: {
        Args: { p_member_id: string; p_pin: string }
        Returns: {
          is_admin: boolean
          user_id: string
        }[]
      }
      admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_members: number
          long_principal: number
          members: number
          pending_payments: number
          short_principal: number
          verified_deposits: number
        }[]
      }
      admin_reject_income: {
        Args: { p_claim_id: string; p_note: string; p_pin: string }
        Returns: undefined
      }
      admin_release_income: {
        Args: {
          p_claim_id: string
          p_deduct: boolean
          p_note: string
          p_pct: number
          p_pin: string
        }
        Returns: string
      }
      admin_report: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_run_income_closing: {
        Args: { p_pin: string; p_type: string }
        Returns: string
      }
      admin_save_income_type: {
        Args: {
          p_auto: boolean
          p_code: string
          p_day: number
          p_deduction: number
          p_frequency: string
          p_one_time_at: string
          p_pin: string
          p_time: string
        }
        Returns: undefined
      }
      admin_set_action_pin: {
        Args: { p_current: string; p_new: string }
        Returns: undefined
      }
      admin_set_member_blocked: {
        Args: { p_blocked: boolean; p_member_id: string; p_pin: string }
        Returns: string
      }
      admin_set_member_leader: {
        Args: { p_leader: boolean; p_member_id: string; p_pin: string }
        Returns: undefined
      }
      admin_update_member: {
        Args: {
          p_full_name: string
          p_member_id: string
          p_mobile: string
          p_pin: string
        }
        Returns: string
      }
      cancel_payment: { Args: { p_id: string }; Returns: undefined }
      cancel_withdrawal: { Args: { p_id: string }; Returns: undefined }
      claim_income: { Args: { p_claim_id: string }; Returns: undefined }
      company_sponsor_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fmt_usd: { Args: { p: number }; Returns: string }
      generate_member_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_sponsor: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          member_id: string
        }[]
      }
      get_my_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          joined_at: string
          member_id: string
        }[]
      }
      get_my_team_count: { Args: Record<PropertyKey, never>; Returns: number }
      get_my_team_levels: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: number
          level: number
          members: number
          short_principal: number
          volume: number
        }[]
      }
      get_my_tree: {
        Args: { p_offset?: number; p_parent?: string; p_search?: string }
        Returns: Json
      }
      get_my_wallet_balance: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      income_ledger: {
        Args: { p_filters?: Json; p_limit?: number; p_offset?: number }
        Returns: Json
      }
      income_run_closing: {
        Args: { p_by: string; p_type: string }
        Returns: string
      }
      mark_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      request_withdrawal: {
        Args: { p_amount: number; p_details: string; p_method: string }
        Returns: string
      }
      roi_payouts_due: {
        Args: {
          p_cycle: number
          p_first: number
          p_start: string
          p_today: string
        }
        Returns: number
      }
      run_due_income_closings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      submit_deposit: {
        Args: {
          p_account?: string
          p_kind: string
          p_method: string
          p_paid_amount: number
          p_reference: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "member"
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
      app_role: ["admin", "member"],
    },
  },
} as const
