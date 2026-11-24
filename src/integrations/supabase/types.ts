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
      appraisals: {
        Row: {
          card: string
          consent: boolean
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          main_photo: string | null
          note: string | null
          photos: string[]
          photos_deleted_at: string | null
          public_photo: string | null
          published_at: string | null
          status: string
          value_max: number | null
          value_min: number | null
          verdict: string | null
        }
        Insert: {
          card: string
          consent: boolean
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          main_photo?: string | null
          note?: string | null
          photos?: string[]
          photos_deleted_at?: string | null
          public_photo?: string | null
          published_at?: string | null
          status?: string
          value_max?: number | null
          value_min?: number | null
          verdict?: string | null
        }
        Update: {
          card?: string
          consent?: boolean
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          main_photo?: string | null
          note?: string | null
          photos?: string[]
          photos_deleted_at?: string | null
          public_photo?: string | null
          published_at?: string | null
          status?: string
          value_max?: number | null
          value_min?: number | null
          verdict?: string | null
        }
        Relationships: []
      }
      break_spots: {
        Row: {
          break_id: string
          created_at: string
          id: string
          name: string
          price: number
          request_id: string | null
          sort: number
          status: string
        }
        Insert: {
          break_id: string
          created_at?: string
          id?: string
          name: string
          price: number
          request_id?: string | null
          sort?: number
          status?: string
        }
        Update: {
          break_id?: string
          created_at?: string
          id?: string
          name?: string
          price?: number
          request_id?: string | null
          sort?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "break_spots_break_id_fkey"
            columns: ["break_id"]
            isOneToOne: false
            referencedRelation: "breaks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_spots_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      breaks: {
        Row: {
          created_at: string
          description: string | null
          id: string
          live_url: string | null
          product: string | null
          status: string
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          live_url?: string | null
          product?: string | null
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          live_url?: string | null
          product?: string | null
          status?: string
          title?: string
        }
        Relationships: []
      }
      card_alerts: {
        Row: {
          code: string
          created_at: string
          email: string
          id: string
          kind: string
          value: string
        }
        Insert: {
          code: string
          created_at?: string
          email: string
          id?: string
          kind: string
          value: string
        }
        Update: {
          code?: string
          created_at?: string
          email?: string
          id?: string
          kind?: string
          value?: string
        }
        Relationships: []
      }
      card_clicks: {
        Row: {
          card_id: string
          created_at: string
          id: string
        }
        Insert: {
          card_id: string
          created_at?: string
          id?: string
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_clicks_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      card_views: {
        Row: {
          card_id: string
          created_at: string
          id: string
          referrer: string | null
        }
        Insert: {
          card_id: string
          created_at?: string
          id?: string
          referrer?: string | null
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: string
          referrer?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "card_views_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          accent_color: string | null
          accent_intensity: number
          accent_mode: string
          available_quantity: number | null
          box_front_image: string | null
          box_lid_image: string | null
          box_pack_image: string | null
          card_format: string
          card_number: string | null
          card_type: string | null
          card_type_other: string | null
          category: string
          certification_number: string | null
          collection: string | null
          competitions: string[]
          condition: string | null
          created_at: string
          description: string
          dive_enabled: boolean
          drop_at: string | null
          drop_name: string | null
          extra_images: string[]
          featured: boolean
          focal_points: Json
          grade_value: string | null
          grading_company: string | null
          guaranteed_value: number | null
          id: string
          image_url: string
          in_vault: boolean
          is_autograph_or_hit: boolean
          is_case_hit: boolean
          is_graded: boolean
          is_hand_signed: boolean
          is_new: boolean
          is_nfs: boolean
          is_numbered: boolean
          is_rookie: boolean
          model_url: string | null
          odds_auto: number | null
          odds_hits: number | null
          odds_numbered: number | null
          offers_enabled: boolean
          orientation: string
          patch_type: string | null
          player: string
          players: string[]
          price: number
          price_comps: Json
          rarity: string | null
          recommendation_score: number
          scan_back_url: string | null
          scan_front_url: string | null
          slug: string
          sold_at: string | null
          sort_order: number
          status: string
          subcategory: string
          tags: string[]
          team: string
          teams: string[]
          title: string
          updated_at: string
          vault_emblem_url: string | null
          vault_order: number | null
          vinted_url: string | null
          wallet_image_url: string | null
        }
        Insert: {
          accent_color?: string | null
          accent_intensity?: number
          accent_mode?: string
          available_quantity?: number | null
          box_front_image?: string | null
          box_lid_image?: string | null
          box_pack_image?: string | null
          card_format?: string
          card_number?: string | null
          card_type?: string | null
          card_type_other?: string | null
          category: string
          certification_number?: string | null
          collection?: string | null
          competitions?: string[]
          condition?: string | null
          created_at?: string
          description?: string
          dive_enabled?: boolean
          drop_at?: string | null
          drop_name?: string | null
          extra_images?: string[]
          featured?: boolean
          focal_points?: Json
          grade_value?: string | null
          grading_company?: string | null
          guaranteed_value?: number | null
          id?: string
          image_url: string
          in_vault?: boolean
          is_autograph_or_hit?: boolean
          is_case_hit?: boolean
          is_graded?: boolean
          is_hand_signed?: boolean
          is_new?: boolean
          is_nfs?: boolean
          is_numbered?: boolean
          is_rookie?: boolean
          model_url?: string | null
          odds_auto?: number | null
          odds_hits?: number | null
          odds_numbered?: number | null
          offers_enabled?: boolean
          orientation?: string
          patch_type?: string | null
          player: string
          players?: string[]
          price?: number
          price_comps?: Json
          rarity?: string | null
          recommendation_score?: number
          scan_back_url?: string | null
          scan_front_url?: string | null
          slug: string
          sold_at?: string | null
          sort_order?: number
          status?: string
          subcategory: string
          tags?: string[]
          team: string
          teams?: string[]
          title: string
          updated_at?: string
          vault_emblem_url?: string | null
          vault_order?: number | null
          vinted_url?: string | null
          wallet_image_url?: string | null
        }
        Update: {
          accent_color?: string | null
          accent_intensity?: number
          accent_mode?: string
          available_quantity?: number | null
          box_front_image?: string | null
          box_lid_image?: string | null
          box_pack_image?: string | null
          card_format?: string
          card_number?: string | null
          card_type?: string | null
          card_type_other?: string | null
          category?: string
          certification_number?: string | null
          collection?: string | null
          competitions?: string[]
          condition?: string | null
          created_at?: string
          description?: string
          dive_enabled?: boolean
          drop_at?: string | null
          drop_name?: string | null
          extra_images?: string[]
          featured?: boolean
          focal_points?: Json
          grade_value?: string | null
          grading_company?: string | null
          guaranteed_value?: number | null
          id?: string
          image_url?: string
          in_vault?: boolean
          is_autograph_or_hit?: boolean
          is_case_hit?: boolean
          is_graded?: boolean
          is_hand_signed?: boolean
          is_new?: boolean
          is_nfs?: boolean
          is_numbered?: boolean
          is_rookie?: boolean
          model_url?: string | null
          odds_auto?: number | null
          odds_hits?: number | null
          odds_numbered?: number | null
          offers_enabled?: boolean
          orientation?: string
          patch_type?: string | null
          player?: string
          players?: string[]
          price?: number
          price_comps?: Json
          rarity?: string | null
          recommendation_score?: number
          scan_back_url?: string | null
          scan_front_url?: string | null
          slug?: string
          sold_at?: string | null
          sort_order?: number
          status?: string
          subcategory?: string
          tags?: string[]
          team?: string
          teams?: string[]
          title?: string
          updated_at?: string
          vault_emblem_url?: string | null
          vault_order?: number | null
          vinted_url?: string | null
          wallet_image_url?: string | null
        }
        Relationships: []
      }
      collection_cards: {
        Row: {
          back_path: string | null
          card_number: string | null
          collection: string | null
          created_at: string
          front_path: string
          id: string
          name: string
          photos_deleted_at: string | null
          public_back: string | null
          public_front: string | null
          review_note: string | null
          reviewed_at: string | null
          sort: number
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          back_path?: string | null
          card_number?: string | null
          collection?: string | null
          created_at?: string
          front_path: string
          id?: string
          name: string
          photos_deleted_at?: string | null
          public_back?: string | null
          public_front?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          sort?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          back_path?: string | null
          card_number?: string | null
          collection?: string | null
          created_at?: string
          front_path?: string
          id?: string
          name?: string
          photos_deleted_at?: string | null
          public_back?: string | null
          public_front?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          sort?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      collection_orphan_photos: {
        Row: {
          bucket: string
          created_at: string
          id: number
          path: string
        }
        Insert: {
          bucket: string
          created_at?: string
          id?: never
          path: string
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: never
          path?: string
        }
        Relationships: []
      }
      collection_rejections: {
        Row: {
          card_name: string
          created_at: string
          dismissed_at: string | null
          id: string
          note: string | null
          user_id: string
        }
        Insert: {
          card_name: string
          created_at?: string
          dismissed_at?: string | null
          id?: string
          note?: string | null
          user_id: string
        }
        Update: {
          card_name?: string
          created_at?: string
          dismissed_at?: string | null
          id?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          read: boolean
          subject: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          read?: boolean
          subject: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          read?: boolean
          subject?: string
        }
        Relationships: []
      }
      event_badges: {
        Row: {
          awarded_at: string
          awarded_by: string | null
          event_id: string
          offer_used_at: string | null
          offer_used_by: string | null
          user_id: string
        }
        Insert: {
          awarded_at?: string
          awarded_by?: string | null
          event_id: string
          offer_used_at?: string | null
          offer_used_by?: string | null
          user_id: string
        }
        Update: {
          awarded_at?: string
          awarded_by?: string | null
          event_id?: string
          offer_used_at?: string | null
          offer_used_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_badges_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      events: {
        Row: {
          active: boolean
          badge_image_url: string | null
          city: string | null
          created_at: string
          ends_on: string
          id: string
          name: string
          offer_expires_on: string | null
          offer_text: string | null
          starts_on: string
        }
        Insert: {
          active?: boolean
          badge_image_url?: string | null
          city?: string | null
          created_at?: string
          ends_on: string
          id?: string
          name: string
          offer_expires_on?: string | null
          offer_text?: string | null
          starts_on: string
        }
        Update: {
          active?: boolean
          badge_image_url?: string | null
          city?: string | null
          created_at?: string
          ends_on?: string
          id?: string
          name?: string
          offer_expires_on?: string | null
          offer_text?: string | null
          starts_on?: string
        }
        Relationships: []
      }
      player_stats: {
        Row: {
          assists: number
          games: number
          goals: number
          id: string
          last5: number[] | null
          player_key: string
          player_name: string
          season: string
          updated_at: string
        }
        Insert: {
          assists?: number
          games?: number
          goals?: number
          id?: string
          last5?: number[] | null
          player_key: string
          player_name: string
          season: string
          updated_at?: string
        }
        Update: {
          assists?: number
          games?: number
          goals?: number
          id?: string
          last5?: number[] | null
          player_key?: string
          player_name?: string
          season?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          badges_public: boolean
          center_logo: string | null
          club: string | null
          collector_number: number
          collects: string
          created_at: string
          display_name: string | null
          handle: string
          level_override: string | null
          looking_for: string | null
          updated_at: string
          user_id: string
          vault_public: boolean
          wallet_image_key: string | null
          wallet_image_url: string | null
        }
        Insert: {
          badges_public?: boolean
          center_logo?: string | null
          club?: string | null
          collector_number?: number
          collects?: string
          created_at?: string
          display_name?: string | null
          handle: string
          level_override?: string | null
          looking_for?: string | null
          updated_at?: string
          user_id: string
          vault_public?: boolean
          wallet_image_key?: string | null
          wallet_image_url?: string | null
        }
        Update: {
          badges_public?: boolean
          center_logo?: string | null
          club?: string | null
          collector_number?: number
          collects?: string
          created_at?: string
          display_name?: string | null
          handle?: string
          level_override?: string | null
          looking_for?: string | null
          updated_at?: string
          user_id?: string
          vault_public?: boolean
          wallet_image_key?: string | null
          wallet_image_url?: string | null
        }
        Relationships: []
      }
      pull_entries: {
        Row: {
          approved_at: string | null
          card: string
          consent: boolean
          created_at: string
          display_name: string
          id: string
          photo: string | null
          photos_deleted_at: string | null
          public_photo: string | null
          status: string
          week: string
        }
        Insert: {
          approved_at?: string | null
          card: string
          consent: boolean
          created_at?: string
          display_name: string
          id?: string
          photo?: string | null
          photos_deleted_at?: string | null
          public_photo?: string | null
          status?: string
          week?: string
        }
        Update: {
          approved_at?: string | null
          card?: string
          consent?: boolean
          created_at?: string
          display_name?: string
          id?: string
          photo?: string | null
          photos_deleted_at?: string | null
          public_photo?: string | null
          status?: string
          week?: string
        }
        Relationships: []
      }
      pull_votes: {
        Row: {
          created_at: string
          entry_id: string
          voter: string
          week: string
        }
        Insert: {
          created_at?: string
          entry_id: string
          voter: string
          week: string
        }
        Update: {
          created_at?: string
          entry_id?: string
          voter?: string
          week?: string
        }
        Relationships: [
          {
            foreignKeyName: "pull_votes_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "pull_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      pull_winners: {
        Row: {
          decided_at: string
          entry_id: string
          votes: number
          week: string
        }
        Insert: {
          decided_at?: string
          entry_id: string
          votes: number
          week: string
        }
        Update: {
          decided_at?: string
          entry_id?: string
          votes?: number
          week?: string
        }
        Relationships: [
          {
            foreignKeyName: "pull_winners_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "pull_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          buyer_email: string
          card_id: string
          cert_code: string
          created_at: string
          id: string
          packing_video_path: string | null
          price_paid: number | null
          purchased_at: string
          user_id: string | null
        }
        Insert: {
          buyer_email: string
          card_id: string
          cert_code?: string
          created_at?: string
          id?: string
          packing_video_path?: string | null
          price_paid?: number | null
          purchased_at?: string
          user_id?: string | null
        }
        Update: {
          buyer_email?: string
          card_id?: string
          cert_code?: string
          created_at?: string
          id?: string
          packing_video_path?: string | null
          price_paid?: number | null
          purchased_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchases_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      requests: {
        Row: {
          card_ids: string[]
          created_at: string
          data: Json
          email: string
          id: string
          kind: string
          message: string | null
          name: string
          read: boolean
          status: string
        }
        Insert: {
          card_ids?: string[]
          created_at?: string
          data?: Json
          email: string
          id?: string
          kind: string
          message?: string | null
          name: string
          read?: boolean
          status?: string
        }
        Update: {
          card_ids?: string[]
          created_at?: string
          data?: Json
          email?: string
          id?: string
          kind?: string
          message?: string | null
          name?: string
          read?: boolean
          status?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      testimonials: {
        Row: {
          author_name: string
          content: string
          created_at: string
          id: string
          image_url: string | null
          is_visible: boolean
          rating: number
          shown_at: string | null
          sort_order: number
          translation: string | null
          updated_at: string
        }
        Insert: {
          author_name?: string
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_visible?: boolean
          rating?: number
          shown_at?: string | null
          sort_order?: number
          translation?: string | null
          updated_at?: string
        }
        Update: {
          author_name?: string
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_visible?: boolean
          rating?: number
          shown_at?: string | null
          sort_order?: number
          translation?: string | null
          updated_at?: string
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
      wallet_pass_requests: {
        Row: {
          created_at: string
          id: number
          kind: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: never
          kind: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      welcome_discounts: {
        Row: {
          code: string
          created_at: string
          used_at: string | null
          used_by: string | null
          user_id: string
        }
        Insert: {
          code?: string
          created_at?: string
          used_at?: string | null
          used_by?: string | null
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          used_at?: string | null
          used_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "welcome_discounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_welcome_discount: {
        Args: { _code: string }
        Returns: {
          display_name: string
          handle: string
        }[]
      }
      award_event_badge: {
        Args: { _code: string; _event_id: string }
        Returns: undefined
      }
      breaks_enabled: { Args: never; Returns: boolean }
      cast_pull_vote: {
        Args: { p_entry: string; p_voter: string }
        Returns: boolean
      }
      collector_by_code: { Args: { _code: string }; Returns: string }
      collector_code_lookup: {
        Args: { _code: string }
        Returns: {
          display_name: string
          handle: string
          is_self: boolean
          used_at: string
          user_id: string
        }[]
      }
      delete_my_account: { Args: never; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hot_cards: {
        Args: { period: string }
        Returns: {
          card_id: string
          views: number
        }[]
      }
      new_welcome_code: { Args: never; Returns: string }
      packing_video_usage: {
        Args: never
        Returns: {
          bytes: number
          path: string
        }[]
      }
      public_badges: {
        Args: { _handle: string }
        Returns: {
          awarded_at: string
          badge_image_url: string
          event_id: string
          name: string
          starts_on: string
        }[]
      }
      public_break: {
        Args: never
        Returns: {
          description: string
          id: string
          live_url: string
          product: string
          status: string
          title: string
        }[]
      }
      public_break_spots: {
        Args: { p_break: string }
        Returns: {
          id: string
          name: string
          price: number
          status: string
        }[]
      }
      public_certificate: {
        Args: { p_code: string }
        Returns: {
          card_id: string
          cert_code: string
          sold_on: string
        }[]
      }
      public_collection: {
        Args: { p_handle: string }
        Returns: {
          card_number: string
          collection: string
          id: string
          name: string
          public_back: string
          public_front: string
          sort: number
        }[]
      }
      public_profile: {
        Args: { p_handle: string }
        Returns: {
          center_logo: string
          club: string
          collector_number: number
          collects: string
          display_name: string
          handle: string
          level_override: string
          looking_for: string
        }[]
      }
      public_vault: {
        Args: { p_handle: string }
        Returns: {
          card_id: string
          cert_code: string
        }[]
      }
      published_appraisals: {
        Args: never
        Returns: {
          card: string
          display_name: string
          id: string
          note: string
          public_photo: string
          published_at: string
          value_max: number
          value_min: number
          verdict: string
        }[]
      }
      pull_current_week: { Args: never; Returns: string }
      pull_of_the_week: {
        Args: never
        Returns: {
          card: string
          display_name: string
          entry_id: string
          public_photo: string
          votes: number
          week: string
        }[]
      }
      pull_vote_totals: {
        Args: never
        Returns: {
          entry_id: string
          votes: number
        }[]
      }
      pull_week_entries: {
        Args: never
        Returns: {
          card: string
          display_name: string
          id: string
          public_photo: string
          week: string
        }[]
      }
      purge_old_collection_rejections: { Args: never; Returns: undefined }
      reserve_break_spots: {
        Args: {
          p_break: string
          p_email: string
          p_name: string
          p_spots: string[]
        }
        Returns: undefined
      }
      review_collection_card: {
        Args: {
          p_id: string
          p_note: string
          p_public_back: string
          p_public_front: string
          p_status: string
        }
        Returns: {
          bucket: string
          path: string
        }[]
      }
      set_profile_level: {
        Args: { p_level: string; p_user: string }
        Returns: undefined
      }
      set_profile_logo: {
        Args: { p_path: string; p_user: string }
        Returns: undefined
      }
      subscribe_card_alerts: {
        Args: { p_code: string; p_email: string; p_items: Json }
        Returns: number
      }
      unsubscribe_card_alerts: { Args: { p_code: string }; Returns: number }
      upcoming_drop: {
        Args: never
        Returns: {
          card_count: number
          drop_at: string
          drop_name: string
          server_now: string
        }[]
      }
      use_event_offer: {
        Args: { _code: string; _event_id: string }
        Returns: undefined
      }
      wallet_note_request: { Args: { p_kind: string }; Returns: boolean }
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
      app_role: ["admin", "user"],
    },
  },
} as const
