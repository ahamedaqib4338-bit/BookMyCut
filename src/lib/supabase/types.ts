// Generated from the database. Regenerate after a migration instead of editing.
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
      admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_email: string
          actor_id: string | null
          at: string
          detail: NonNullable<Json>
          id: number
          subject_id: string | null
          subject_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string
          actor_id?: string | null
          at?: string
          detail?: NonNullable<Json>
          id?: never
          subject_id?: string | null
          subject_name?: string
        }
        Update: {
          action?: string
          actor_email?: string
          actor_id?: string | null
          at?: string
          detail?: NonNullable<Json>
          id?: never
          subject_id?: string | null
          subject_name?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          created_at: string
          date: string
          duration: number
          during: unknown
          group_id: string | null
          id: string
          kind: string
          name: string
          salon_id: string
          staff_id: string
          start_time: string
        }
        Insert: {
          created_at?: string
          date: string
          duration: number
          during?: never
          group_id?: string | null
          id?: string
          kind: string
          name?: string
          salon_id: string
          staff_id: string
          start_time: string
        }
        Update: {
          created_at?: string
          date?: string
          duration?: number
          during?: never
          group_id?: string | null
          id?: string
          kind?: string
          name?: string
          salon_id?: string
          staff_id?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_staff_id_salon_id_fkey"
            columns: ["staff_id", "salon_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "salon_id"]
          },
        ]
      }
      bookings: {
        Row: {
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string
          date: string
          duration: number
          during: unknown
          fee: number
          id: string
          price: number
          reference: string
          salon_id: string
          salon_name: string
          service_id: string | null
          service_name: string
          staff_id: string | null
          staff_name: string
          start_time: string
          status: Database["public"]["Enums"]["booking_status"]
          type: Database["public"]["Enums"]["booking_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          customer_name: string
          customer_phone?: string
          date: string
          duration: number
          during?: never
          fee: number
          id?: string
          price: number
          reference?: string
          salon_id: string
          salon_name: string
          service_id?: string | null
          service_name: string
          staff_id?: string | null
          staff_name: string
          start_time: string
          status: Database["public"]["Enums"]["booking_status"]
          type: Database["public"]["Enums"]["booking_type"]
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string
          date?: string
          duration?: number
          during?: never
          fee?: number
          id?: string
          price?: number
          reference?: string
          salon_id?: string
          salon_name?: string
          service_id?: string | null
          service_name?: string
          staff_id?: string | null
          staff_name?: string
          start_time?: string
          status?: Database["public"]["Enums"]["booking_status"]
          type?: Database["public"]["Enums"]["booking_type"]
        }
        Relationships: [
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      enquiries: {
        Row: {
          city: string
          contact_name: string
          created_at: string
          email: string
          id: string
          message: string
          phone: string
          salon_name: string
          status: Database["public"]["Enums"]["enquiry_status"]
        }
        ComputedFields: never
        Insert: {
          city: string
          contact_name: string
          created_at?: string
          email: string
          id?: string
          message: string
          phone: string
          salon_name: string
          status?: Database["public"]["Enums"]["enquiry_status"]
        }
        Update: {
          city?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          message?: string
          phone?: string
          salon_name?: string
          status?: Database["public"]["Enums"]["enquiry_status"]
        }
        Relationships: []
      }
      inquiries: {
        Row: {
          booking_id: string | null
          created_at: string
          customer_id: string
          customer_name: string
          customer_phone: string
          date: string
          declined: boolean
          duration: number
          gender: string
          id: string
          price: number
          salon_id: string
          salon_name: string
          service_id: string | null
          service_name: string
          staff_id: string | null
          staff_name: string
          start_time: string
          unread_by_customer: boolean
          unread_by_salon: boolean
        }
        Insert: {
          booking_id?: string | null
          created_at?: string
          customer_id: string
          customer_name: string
          customer_phone: string
          date: string
          declined?: boolean
          duration: number
          gender: string
          id?: string
          price: number
          salon_id: string
          salon_name: string
          service_id?: string | null
          service_name: string
          staff_id?: string | null
          staff_name: string
          start_time: string
          unread_by_customer?: boolean
          unread_by_salon?: boolean
        }
        Update: {
          booking_id?: string | null
          created_at?: string
          customer_id?: string
          customer_name?: string
          customer_phone?: string
          date?: string
          declined?: boolean
          duration?: number
          gender?: string
          id?: string
          price?: number
          salon_id?: string
          salon_name?: string
          service_id?: string | null
          service_name?: string
          staff_id?: string | null
          staff_name?: string
          start_time?: string
          unread_by_customer?: boolean
          unread_by_salon?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "inquiries_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          created_at: string
          expires_at: string
          salon_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          salon_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          salon_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: true
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          created_at: string
          id: number
          inquiry_id: string
          sender: string
          text: string
        }
        Insert: {
          created_at?: string
          id?: never
          inquiry_id: string
          sender: string
          text: string
        }
        Update: {
          created_at?: string
          id?: never
          inquiry_id?: string
          sender?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          city: string
          created_at: string
          email: string
          gender: string | null
          id: string
          name: string
          phone: string
          status: Database["public"]["Enums"]["customer_status"]
        }
        ComputedFields: never
        Insert: {
          city?: string
          created_at?: string
          email?: string
          gender?: string | null
          id: string
          name?: string
          phone?: string
          status?: Database["public"]["Enums"]["customer_status"]
        }
        Update: {
          city?: string
          created_at?: string
          email?: string
          gender?: string | null
          id?: string
          name?: string
          phone?: string
          status?: Database["public"]["Enums"]["customer_status"]
        }
        Relationships: []
      }
      reviews: {
        Row: {
          author: string
          booking_id: string | null
          created_at: string
          id: string
          rating: number
          salon_id: string
          service: string
          text: string
        }
        ComputedFields: never
        Insert: {
          author: string
          booking_id?: string | null
          created_at?: string
          id?: string
          rating: number
          salon_id: string
          service?: string
          text: string
        }
        Update: {
          author?: string
          booking_id?: string | null
          created_at?: string
          id?: string
          rating?: number
          salon_id?: string
          service?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salon_hours: {
        Row: {
          closed: boolean
          closes: string
          opens: string
          salon_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          closed?: boolean
          closes: string
          opens: string
          salon_id: string
          weekday: number
        }
        Update: {
          closed?: boolean
          closes?: string
          opens?: string
          salon_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "salon_hours_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salon_members: {
        Row: {
          created_at: string
          salon_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          salon_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          salon_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "salon_members_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salon_private: {
        Row: {
          owner_checked: boolean
          owner_email: string
          owner_name: string
          premises_checked: boolean
          registration_checked: boolean
          registration_no: string
          salon_id: string
        }
        ComputedFields: never
        Insert: {
          owner_checked?: boolean
          owner_email?: string
          owner_name?: string
          premises_checked?: boolean
          registration_checked?: boolean
          registration_no?: string
          salon_id: string
        }
        Update: {
          owner_checked?: boolean
          owner_email?: string
          owner_name?: string
          premises_checked?: boolean
          registration_checked?: boolean
          registration_no?: string
          salon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "salon_private_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: true
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salons: {
        Row: {
          address: string
          area: string
          booking_mode: Database["public"]["Enums"]["booking_mode"]
          city: string
          cover: string
          created_at: string
          description: string
          email: string
          featured: boolean
          gallery: string[]
          id: string
          lead_slots: number
          name: string
          phone: string
          published_at: string | null
          rating: number
          review_count: number
          slug: string
          status: Database["public"]["Enums"]["salon_status"]
          tagline: string
          theme: Database["public"]["Enums"]["salon_theme"]
        }
        ComputedFields: never
        Insert: {
          address?: string
          area?: string
          booking_mode?: Database["public"]["Enums"]["booking_mode"]
          city?: string
          cover?: string
          created_at?: string
          description?: string
          email?: string
          featured?: boolean
          gallery?: string[]
          id?: string
          lead_slots?: number
          name: string
          phone?: string
          published_at?: string | null
          rating?: number
          review_count?: number
          slug: string
          status?: Database["public"]["Enums"]["salon_status"]
          tagline?: string
          theme?: Database["public"]["Enums"]["salon_theme"]
        }
        Update: {
          address?: string
          area?: string
          booking_mode?: Database["public"]["Enums"]["booking_mode"]
          city?: string
          cover?: string
          created_at?: string
          description?: string
          email?: string
          featured?: boolean
          gallery?: string[]
          id?: string
          lead_slots?: number
          name?: string
          phone?: string
          published_at?: string | null
          rating?: number
          review_count?: number
          slug?: string
          status?: Database["public"]["Enums"]["salon_status"]
          tagline?: string
          theme?: Database["public"]["Enums"]["salon_theme"]
        }
        Relationships: []
      }
      services: {
        Row: {
          category: Database["public"]["Enums"]["category"]
          description: string
          duration: number
          id: string
          instant: boolean | null
          name: string
          position: number
          price: number
          salon_id: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["category"]
          description?: string
          duration: number
          id?: string
          instant?: boolean | null
          name: string
          position?: number
          price: number
          salon_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["category"]
          description?: string
          duration?: number
          id?: string
          instant?: boolean | null
          name?: string
          position?: number
          price?: number
          salon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          days: number[]
          ends: string
          id: string
          name: string
          position: number
          salon_id: string
          starts: string
          title: string
        }
        ComputedFields: never
        Insert: {
          days?: number[]
          ends: string
          id?: string
          name: string
          position?: number
          salon_id: string
          starts: string
          title?: string
        }
        Update: {
          days?: number[]
          ends?: string
          id?: string
          name?: string
          position?: number
          salon_id?: string
          starts?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_services: {
        Row: {
          salon_id: string
          service_id: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          salon_id: string
          service_id: string
          staff_id: string
        }
        Update: {
          salon_id?: string
          service_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_services_service_id_salon_id_fkey"
            columns: ["service_id", "salon_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id", "salon_id"]
          },
          {
            foreignKeyName: "staff_services_staff_id_salon_id_fkey"
            columns: ["staff_id", "salon_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "salon_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: string }
      accept_inquiry: {
        Args: {
          p_date: string
          p_duration: number
          p_inquiry: string
          p_price: number
          p_time: string
        }
        Returns: undefined
      }
      add_half_hour: { Args: { p_id: string }; Returns: undefined }
      book_appointment: {
        Args: {
          p_date: string
          p_service: string
          p_staff: string
          p_time: string
        }
        Returns: {
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string
          date: string
          duration: number
          during: unknown
          fee: number
          id: string
          price: number
          reference: string
          salon_id: string
          salon_name: string
          service_id: string | null
          service_name: string
          staff_id: string | null
          staff_name: string
          start_time: string
          status: Database["public"]["Enums"]["booking_status"]
          type: Database["public"]["Enums"]["booking_type"]
        }
        SetofOptions: {
          from: "*"
          to: "bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      busy_times: { Args: { p_slug: string }; Returns: Json }
      close_time: {
        Args: { p_date: string; p_minutes: number; p_staff: string[] }
        Returns: Database["public"]["Tables"]["bookings"]["Row"][]
      }
      create_invitation: { Args: { p_salon: string }; Returns: string }
      decline_inquiry: {
        Args: {
          p_inquiry: string
        }
        Returns: undefined
      }
      delete_my_account: { Args: never; Returns: undefined }
      fill_time: {
        Args: { p_date: string; p_staff: string; p_time: string }
        Returns: string
      }
      invitation_details: {
        Args: { p_token: string }
        Returns: {
          email: string
          owner_name: string
          salon_name: string
        }[]
      }
      mark_read: {
        Args: {
          p_inquiry: string
        }
        Returns: undefined
      }
      pay_offer: {
        Args: {
          p_booking: string
        }
        Returns: undefined
      }
      remove_owner_access: { Args: { p_salon: string }; Returns: undefined }
      reschedule_booking: {
        Args: { p_booking: string; p_date: string; p_time: string }
        Returns: Database["public"]["Enums"]["booking_status"]
      }
      save_salon: {
        Args: { p_enquiry?: string; p_salon: Json }
        Returns: string
      }
      save_salon_profile: {
        Args: { p_profile: Json; p_salon: string }
        Returns: undefined
      }
      save_service: {
        Args: { p_salon: string; p_service: Json; p_staff: string[] }
        Returns: string
      }
      save_staff: {
        Args: { p_member: Json; p_salon: string; p_services: string[] }
        Returns: string
      }
      send_inquiry: {
        Args: {
          p_date: string
          p_gender: string
          p_service: string
          p_staff: string
          p_text: string
          p_time: string
        }
        Returns: Database["public"]["Tables"]["inquiries"]["Row"]
      }
      send_message: {
        Args: {
          p_inquiry: string
          p_text: string
        }
        Returns: undefined
      }
      set_booking_status: {
        Args: {
          p_booking: string
          p_status: Database["public"]["Enums"]["booking_status"]
        }
        Returns: undefined
      }
      set_customer_status: {
        Args: {
          p_customer: string
          p_status: Database["public"]["Enums"]["customer_status"]
        }
        Returns: undefined
      }
      set_salon_status: {
        Args: {
          p_salon: string
          p_status: Database["public"]["Enums"]["salon_status"]
        }
        Returns: undefined
      }
      walk_in: { Args: { p_staff: string }; Returns: string }
      withdraw_offer: {
        Args: {
          p_inquiry: string
        }
        Returns: undefined
      }
    }
    Enums: {
      booking_mode: "auto" | "manual"
      booking_status:
        | "pending"
        | "confirmed"
        | "completed"
        | "cancelled"
        | "rejected"
      booking_type: "instant" | "request"
      category:
        | "hair"
        | "colour"
        | "beauty"
        | "skin"
        | "nails"
        | "bridal"
        | "mens"
        | "spa"
      customer_status: "active" | "suspended"
      enquiry_status: "new" | "accepted" | "declined"
      salon_status: "draft" | "approved" | "suspended"
      salon_theme:
        | "rose"
        | "sage"
        | "ocean"
        | "plum"
        | "terracotta"
        | "bronze"
        | "midnight"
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
      booking_mode: ["auto", "manual"],
      booking_status: [
        "pending",
        "confirmed",
        "completed",
        "cancelled",
        "rejected",
      ],
      booking_type: ["instant", "request"],
      category: [
        "hair",
        "colour",
        "beauty",
        "skin",
        "nails",
        "bridal",
        "mens",
        "spa",
      ],
      customer_status: ["active", "suspended"],
      enquiry_status: ["new", "accepted", "declined"],
      salon_status: ["draft", "approved", "suspended"],
      salon_theme: [
        "rose",
        "sage",
        "ocean",
        "plum",
        "terracotta",
        "bronze",
        "midnight",
      ],
    },
  },
} as const
