

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "badge_status_changes": {
                  Row: {
                    "badge_id": string,"changed_by": string | null,"created_at": string,"effective_at": string,"from_status": string,"id": string,"reason": string,"to_status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "badge_id": string,"changed_by"?: string | null,"created_at"?: string,"effective_at"?: string,"from_status": string,"id"?: string,"reason": string,"to_status": string
                  }
                  Update: {
                    "badge_id"?: string,"changed_by"?: string | null,"created_at"?: string,"effective_at"?: string,"from_status"?: string,"id"?: string,"reason"?: string,"to_status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "badge_status_changes_badge_id_fkey"
      columns: ["badge_id"]
isOneToOne: false
      referencedRelation: "badges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "badge_status_changes_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"badge_submissions": {
                  Row: {
                    "approved_at": string,"approved_by": string,"badge_id": string,"evidence_submission_id": string,"review_decision_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at": string,"approved_by": string,"badge_id": string,"evidence_submission_id": string,"review_decision_id": string
                  }
                  Update: {
                    "approved_at"?: string,"approved_by"?: string,"badge_id"?: string,"evidence_submission_id"?: string,"review_decision_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "badge_submissions_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "badge_submissions_badge_id_fkey"
      columns: ["badge_id"]
isOneToOne: false
      referencedRelation: "badges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "badge_submissions_evidence_submission_id_fkey"
      columns: ["evidence_submission_id"]
isOneToOne: false
      referencedRelation: "evidence_submissions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "badge_submissions_review_decision_id_fkey"
      columns: ["review_decision_id"]
isOneToOne: false
      referencedRelation: "review_decisions"
      referencedColumns: ["id"]
    }
                  ]
                },"badge_types": {
                  Row: {
                    "active": boolean,"created_at": string,"description": string | null,"duration_months": number,"icon": string,"id": string,"name": string,"position": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"duration_months"?: number,"icon": string,"id"?: string,"name": string,"position": number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"duration_months"?: number,"icon"?: string,"id"?: string,"name"?: string,"position"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"badges": {
                  Row: {
                    "badge_type_id": string,"created_at": string,"expires_at": string,"farm_id": string,"granted_at": string,"id": string,"public_id": string,"revoked_at": string | null,"revoked_reason": string | null,"status": Database["public"]['Enums']["badge_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "badge_type_id": string,"created_at"?: string,"expires_at": string,"farm_id": string,"granted_at"?: string,"id"?: string,"public_id"?: string,"revoked_at"?: string | null,"revoked_reason"?: string | null,"status"?: Database["public"]['Enums']["badge_status"],"updated_at"?: string
                  }
                  Update: {
                    "badge_type_id"?: string,"created_at"?: string,"expires_at"?: string,"farm_id"?: string,"granted_at"?: string,"id"?: string,"public_id"?: string,"revoked_at"?: string | null,"revoked_reason"?: string | null,"status"?: Database["public"]['Enums']["badge_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "badges_badge_type_id_fkey"
      columns: ["badge_type_id"]
isOneToOne: false
      referencedRelation: "badge_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "badges_farm_id_fkey"
      columns: ["farm_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id"]
    }
                  ]
                },"consents": {
                  Row: {
                    "created_at": string,"granted_at": string,"id": string,"profile_id": string,"revoked_at": string | null,"type": Database["public"]['Enums']["consent_type"],"updated_at": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_at": string,"id"?: string,"profile_id": string,"revoked_at"?: string | null,"type": Database["public"]['Enums']["consent_type"],"updated_at"?: string,"version": string
                  }
                  Update: {
                    "created_at"?: string,"granted_at"?: string,"id"?: string,"profile_id"?: string,"revoked_at"?: string | null,"type"?: Database["public"]['Enums']["consent_type"],"updated_at"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consents_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"criteria": {
                  Row: {
                    "active": boolean,"badge_type_id": string,"created_at": string,"description": string | null,"id": string,"name": string,"rubric": string | null,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"badge_type_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"name": string,"rubric"?: string | null,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "active"?: boolean,"badge_type_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"name"?: string,"rubric"?: string | null,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "criteria_badge_type_id_fkey"
      columns: ["badge_type_id"]
isOneToOne: false
      referencedRelation: "badge_types"
      referencedColumns: ["id"]
    }
                  ]
                },"evidence_fields": {
                  Row: {
                    "created_at": string,"criteria_id": string,"field_type": Database["public"]['Enums']["evidence_field_type"],"help_text": string | null,"id": string,"label": string,"position": number,"required": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"criteria_id": string,"field_type": Database["public"]['Enums']["evidence_field_type"],"help_text"?: string | null,"id"?: string,"label": string,"position": number,"required"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"criteria_id"?: string,"field_type"?: Database["public"]['Enums']["evidence_field_type"],"help_text"?: string | null,"id"?: string,"label"?: string,"position"?: number,"required"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evidence_fields_criteria_id_fkey"
      columns: ["criteria_id"]
isOneToOne: false
      referencedRelation: "criteria"
      referencedColumns: ["id"]
    }
                  ]
                },"evidence_submission_fields": {
                  Row: {
                    "created_at": string,"date_value": string | null,"description": string | null,"evidence_field_id": string,"evidence_submission_id": string,"path": string | null,"text_value": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_value"?: string | null,"description"?: string | null,"evidence_field_id": string,"evidence_submission_id": string,"path"?: string | null,"text_value"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"date_value"?: string | null,"description"?: string | null,"evidence_field_id"?: string,"evidence_submission_id"?: string,"path"?: string | null,"text_value"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evidence_submission_fields_evidence_field_id_fkey"
      columns: ["evidence_field_id"]
isOneToOne: false
      referencedRelation: "evidence_fields"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidence_submission_fields_evidence_submission_id_fkey"
      columns: ["evidence_submission_id"]
isOneToOne: false
      referencedRelation: "evidence_submissions"
      referencedColumns: ["id"]
    }
                  ]
                },"evidence_submissions": {
                  Row: {
                    "created_at": string,"criteria_id": string,"criteria_version": number | null,"farm_id": string,"id": string,"status": Database["public"]['Enums']["evidence_submission_status"],"submitted_at": string | null,"summary": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"criteria_id": string,"criteria_version"?: number | null,"farm_id": string,"id"?: string,"status"?: Database["public"]['Enums']["evidence_submission_status"],"submitted_at"?: string | null,"summary"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"criteria_id"?: string,"criteria_version"?: number | null,"farm_id"?: string,"id"?: string,"status"?: Database["public"]['Enums']["evidence_submission_status"],"submitted_at"?: string | null,"summary"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evidence_submissions_criteria_id_fkey"
      columns: ["criteria_id"]
isOneToOne: false
      referencedRelation: "criteria"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidence_submissions_farm_id_fkey"
      columns: ["farm_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id"]
    }
                  ]
                },"farms": {
                  Row: {
                    "address_city": string | null,"address_state": string | null,"address_street": string | null,"address_zip": string | null,"approval_status": boolean,"approved_at": string | null,"approved_by": string | null,"contact_email": string | null,"contact_person": string | null,"contact_phone": string | null,"created_at": string,"description": string | null,"farm_name": string,"geocode_attempted_at": string | null,"id": string,"latitude": number | null,"listed_status": boolean,"located_at": string | null,"location_precision": Database["public"]['Enums']["farm_location_precision"] | null,"location_source": Database["public"]['Enums']["farm_location_source"] | null,"longitude": number | null,"profile_id": string,"public_id": string,"setup_at": string | null,"show_exact_location": boolean,"time_zone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address_city"?: string | null,"address_state"?: string | null,"address_street"?: string | null,"address_zip"?: string | null,"approval_status"?: boolean,"approved_at"?: string | null,"approved_by"?: string | null,"contact_email"?: string | null,"contact_person"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"description"?: string | null,"farm_name": string,"geocode_attempted_at"?: string | null,"id"?: string,"latitude"?: number | null,"listed_status"?: boolean,"located_at"?: string | null,"location_precision"?: Database["public"]['Enums']["farm_location_precision"] | null,"location_source"?: Database["public"]['Enums']["farm_location_source"] | null,"longitude"?: number | null,"profile_id": string,"public_id"?: string,"setup_at"?: string | null,"show_exact_location"?: boolean,"time_zone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address_city"?: string | null,"address_state"?: string | null,"address_street"?: string | null,"address_zip"?: string | null,"approval_status"?: boolean,"approved_at"?: string | null,"approved_by"?: string | null,"contact_email"?: string | null,"contact_person"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"description"?: string | null,"farm_name"?: string,"geocode_attempted_at"?: string | null,"id"?: string,"latitude"?: number | null,"listed_status"?: boolean,"located_at"?: string | null,"location_precision"?: Database["public"]['Enums']["farm_location_precision"] | null,"location_source"?: Database["public"]['Enums']["farm_location_source"] | null,"longitude"?: number | null,"profile_id"?: string,"public_id"?: string,"setup_at"?: string | null,"show_exact_location"?: boolean,"time_zone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "farms_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "farms_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"name": string,"revoked_at": string | null,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"email": string,"expires_at": string,"id"?: string,"invited_by"?: string | null,"name": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"name"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "changed_fields": (string)[],"created_at": string,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"message": string,"profile_id": string,"read_at": string | null,"title": string,"volunteer_opportunity_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_fields": (string)[],"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["notification_kind"],"message": string,"profile_id": string,"read_at"?: string | null,"title": string,"volunteer_opportunity_id"?: string | null
                  }
                  Update: {
                    "changed_fields"?: (string)[],"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["notification_kind"],"message"?: string,"profile_id"?: string,"read_at"?: string | null,"title"?: string,"volunteer_opportunity_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_volunteer_opportunity_id_fkey"
      columns: ["volunteer_opportunity_id"]
isOneToOne: false
      referencedRelation: "volunteer_opportunities"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "category": Database["public"]['Enums']["product_category"],"created_at": string,"description": string | null,"farm_id": string,"id": string,"name": string,"public_id": string,"quantity": number | null,"sold_out": boolean,"token_value": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": Database["public"]['Enums']["product_category"],"created_at"?: string,"description"?: string | null,"farm_id": string,"id"?: string,"name": string,"public_id"?: string,"quantity"?: number | null,"sold_out"?: boolean,"token_value": number,"updated_at"?: string
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["product_category"],"created_at"?: string,"description"?: string | null,"farm_id"?: string,"id"?: string,"name"?: string,"public_id"?: string,"quantity"?: number | null,"sold_out"?: boolean,"token_value"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_farm_id_fkey"
      columns: ["farm_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"disabled_at": string | null,"id": string,"name": string,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"disabled_at"?: string | null,"id": string,"name": string,"role": Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"disabled_at"?: string | null,"id"?: string,"name"?: string,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"redemption_handovers": {
                  Row: {
                    "exchange_id": string,"handed_over_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "exchange_id": string,"handed_over_at"?: string
                  }
                  Update: {
                    "exchange_id"?: string,"handed_over_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "redemption_handovers_exchange_id_fkey"
      columns: ["exchange_id"]
isOneToOne: true
      referencedRelation: "token_transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"review_decisions": {
                  Row: {
                    "created_at": string,"decision": Database["public"]['Enums']["review_decision_outcome"],"evidence_submission_id": string,"id": string,"reason": string | null,"reviewer_id": string,"submitted_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decision"?: Database["public"]['Enums']["review_decision_outcome"],"evidence_submission_id": string,"id"?: string,"reason"?: string | null,"reviewer_id": string,"submitted_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"decision"?: Database["public"]['Enums']["review_decision_outcome"],"evidence_submission_id"?: string,"id"?: string,"reason"?: string | null,"reviewer_id"?: string,"submitted_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_decisions_evidence_submission_id_fkey"
      columns: ["evidence_submission_id"]
isOneToOne: false
      referencedRelation: "evidence_submissions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_decisions_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"state_time_zones": {
                  Row: {
                    "state_code": string,"state_name": string,"time_zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "state_code": string,"state_name": string,"time_zone": string
                  }
                  Update: {
                    "state_code"?: string,"state_name"?: string,"time_zone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"token_transactions": {
                  Row: {
                    "amount": number,"corrects_transaction_id": string | null,"created_at": string,"farm_id": string,"id": string,"kind": Database["public"]['Enums']["token_transaction_kind"],"product_id": string | null,"profile_id": string,"quantity": number | null,"request_id": string | null,"volunteer_signup_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"corrects_transaction_id"?: string | null,"created_at"?: string,"farm_id": string,"id"?: string,"kind": Database["public"]['Enums']["token_transaction_kind"],"product_id"?: string | null,"profile_id": string,"quantity"?: number | null,"request_id"?: string | null,"volunteer_signup_id"?: string | null
                  }
                  Update: {
                    "amount"?: number,"corrects_transaction_id"?: string | null,"created_at"?: string,"farm_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["token_transaction_kind"],"product_id"?: string | null,"profile_id"?: string,"quantity"?: number | null,"request_id"?: string | null,"volunteer_signup_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "token_transactions_corrects_transaction_id_fkey"
      columns: ["corrects_transaction_id"]
isOneToOne: false
      referencedRelation: "token_transactions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "token_transactions_farm_id_fkey"
      columns: ["farm_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "token_transactions_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "token_transactions_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "token_transactions_volunteer_signup_id_fkey"
      columns: ["volunteer_signup_id"]
isOneToOne: true
      referencedRelation: "volunteer_signups"
      referencedColumns: ["id"]
    }
                  ]
                },"volunteer_opportunities": {
                  Row: {
                    "accessibility_features": (string)[],"accessibility_info": string | null,"cancelled_at": string | null,"cancelled_reason": string | null,"capacity": number,"completion_requirements": string | null,"created_at": string,"description": string | null,"end_at": string,"farm_id": string,"id": string,"safety_info": string | null,"start_at": string,"status": Database["public"]['Enums']["volunteer_opportunity_status"],"terms_version": number,"title": string,"token_amt": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accessibility_features"?: (string)[],"accessibility_info"?: string | null,"cancelled_at"?: string | null,"cancelled_reason"?: string | null,"capacity": number,"completion_requirements"?: string | null,"created_at"?: string,"description"?: string | null,"end_at": string,"farm_id": string,"id"?: string,"safety_info"?: string | null,"start_at": string,"status"?: Database["public"]['Enums']["volunteer_opportunity_status"],"terms_version"?: number,"title": string,"token_amt": number,"updated_at"?: string
                  }
                  Update: {
                    "accessibility_features"?: (string)[],"accessibility_info"?: string | null,"cancelled_at"?: string | null,"cancelled_reason"?: string | null,"capacity"?: number,"completion_requirements"?: string | null,"created_at"?: string,"description"?: string | null,"end_at"?: string,"farm_id"?: string,"id"?: string,"safety_info"?: string | null,"start_at"?: string,"status"?: Database["public"]['Enums']["volunteer_opportunity_status"],"terms_version"?: number,"title"?: string,"token_amt"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_opportunities_farm_id_fkey"
      columns: ["farm_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id"]
    }
                  ]
                },"volunteer_opportunity_terms": {
                  Row: {
                    "accessibility_features": (string)[],"accessibility_info": string | null,"completion_requirements": string | null,"created_at": string,"end_at": string,"safety_info": string | null,"start_at": string,"token_amt": number,"version": number,"volunteer_opportunity_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accessibility_features": (string)[],"accessibility_info"?: string | null,"completion_requirements"?: string | null,"created_at"?: string,"end_at": string,"safety_info"?: string | null,"start_at": string,"token_amt": number,"version": number,"volunteer_opportunity_id": string
                  }
                  Update: {
                    "accessibility_features"?: (string)[],"accessibility_info"?: string | null,"completion_requirements"?: string | null,"created_at"?: string,"end_at"?: string,"safety_info"?: string | null,"start_at"?: string,"token_amt"?: number,"version"?: number,"volunteer_opportunity_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_opportunity_terms_volunteer_opportunity_id_fkey"
      columns: ["volunteer_opportunity_id"]
isOneToOne: false
      referencedRelation: "volunteer_opportunities"
      referencedColumns: ["id"]
    }
                  ]
                },"volunteer_signups": {
                  Row: {
                    "cancelled_at": string | null,"created_at": string,"decided_at": string | null,"decided_by": string | null,"id": string,"profile_id": string,"reason_incomplete": string | null,"signed_up_at": string,"status": Database["public"]['Enums']["volunteer_signup_status"],"terms_accepted_at": string,"terms_version": number,"updated_at": string,"volunteer_opportunity_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"profile_id": string,"reason_incomplete"?: string | null,"signed_up_at"?: string,"status"?: Database["public"]['Enums']["volunteer_signup_status"],"terms_accepted_at": string,"terms_version": number,"updated_at"?: string,"volunteer_opportunity_id": string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"profile_id"?: string,"reason_incomplete"?: string | null,"signed_up_at"?: string,"status"?: Database["public"]['Enums']["volunteer_signup_status"],"terms_accepted_at"?: string,"terms_version"?: number,"updated_at"?: string,"volunteer_opportunity_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_signups_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_signups_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_signups_terms_version_fkey"
      columns: ["volunteer_opportunity_id","terms_version"]
isOneToOne: false
      referencedRelation: "volunteer_opportunity_terms"
      referencedColumns: ["volunteer_opportunity_id","version"]
    },{
      foreignKeyName: "volunteer_signups_volunteer_opportunity_id_fkey"
      columns: ["volunteer_opportunity_id"]
isOneToOne: false
      referencedRelation: "volunteer_opportunities"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "profile_token_balances": {
                  Row: {
                    "farm_id": string | null,"profile_id": string | null,"token_balance": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "token_transactions_farm_id_fkey"
      columns: ["farm_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "token_transactions_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "admin_audit_events":
{ Args: { "p_before_at"?: string,"p_before_id"?: string,"p_event_id"?: string,"p_from"?: string,"p_limit"?: number,"p_search"?: string,"p_to"?: string,"p_types"?: (string)[] }; Returns: {
              "actor_id": string,"actor_name": string,"actor_role": Database["public"]['Enums']["user_role"],"changes": Json,"event_id": string,"event_type": string,"farm_id": string,"farm_name": string,"member_id": string,"member_name": string,"occurred_at": string,"subject_id": string,"subject_kind": string,"subject_name": string,"total_count": number
            }[]
                           },
"admin_criteria":
{ Args: { "p_criterion_id"?: string }; Returns: {
              "active": boolean,"badge_type_id": string,"created_at": string,"description": string,"fields": Json,"has_submissions": boolean,"id": string,"name": string,"rubric": string,"updated_at": string,"version": number
            }[]
                           },
"admin_exists":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"admin_farms":
{ Args: { "p_after_id"?: string,"p_after_name"?: string,"p_limit"?: number }; Returns: {
              "address_city": string,"address_state": string,"address_street": string,"address_zip": string,"approval_status": boolean,"approved_at": string,"contact_email": string,"contact_person": string,"contact_phone": string,"description": string,"farm_name": string,"id": string,"listed_status": boolean,"public_id": string,"setup_at": string,"signed_up_at": string,"time_zone": string
            }[]
                           },
"admin_users":
{ Args: { "p_after_id"?: string,"p_after_name"?: string,"p_limit"?: number,"p_role"?: Database["public"]['Enums']["user_role"],"p_search"?: string,"p_status"?: string }; Returns: {
              "email": string,"farm_id": string,"farm_name": string,"id": string,"invitation_id": string,"name": string,"person_name": string,"profile_id": string,"role": Database["public"]['Enums']["user_role"],"since": string,"status": string,"total_count": number
            }[]
                           },
"approve_farm":
{ Args: { "p_farm_id": string }; Returns: {
              "address_city": string | null,
"address_state": string | null,
"address_street": string | null,
"address_zip": string | null,
"approval_status": boolean,
"approved_at": string | null,
"approved_by": string | null,
"contact_email": string | null,
"contact_person": string | null,
"contact_phone": string | null,
"created_at": string,
"description": string | null,
"farm_name": string,
"geocode_attempted_at": string | null,
"id": string,
"latitude": number | null,
"listed_status": boolean,
"located_at": string | null,
"location_precision": Database["public"]['Enums']["farm_location_precision"] | null,
"location_source": Database["public"]['Enums']["farm_location_source"] | null,
"longitude": number | null,
"profile_id": string,
"public_id": string,
"setup_at": string | null,
"show_exact_location": boolean,
"time_zone": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "farms"
        isOneToOne: true
        isSetofReturn: false
      } },
"badge_approvals":
{ Args: { "p_public_id": string }; Returns: {
              "approved_at": string,"criteria_id": string,"criteria_version": number,"criterion_name": string,"reviewer_name": string
            }[]
                           },
"badge_status_history":
{ Args: { "p_public_id": string }; Returns: {
              "changed_by_name": string,"effective_at": string,"from_status": string,"id": string,"reason": string,"to_status": string
            }[]
                           },
"can_read_submitted_evidence":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"cancel_volunteer_opportunity":
{ Args: { "p_opportunity_id": string,"p_reason"?: string }; Returns: {
              "accessibility_features": (string)[],
"accessibility_info": string | null,
"cancelled_at": string | null,
"cancelled_reason": string | null,
"capacity": number,
"completion_requirements": string | null,
"created_at": string,
"description": string | null,
"end_at": string,
"farm_id": string,
"id": string,
"safety_info": string | null,
"start_at": string,
"status": Database["public"]['Enums']["volunteer_opportunity_status"],
"terms_version": number,
"title": string,
"token_amt": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "volunteer_opportunities"
        isOneToOne: true
        isSetofReturn: false
      } },
"check_evidence_removal":
{ Args: { "p_field_id": string,"p_submission_id": string,"p_upload_id": string }; Returns: {
              "file_path": string,"present": boolean
            }[]
                           },
"check_evidence_upload":
{ Args: { "p_field_id": string,"p_submission_id": string,"p_upload_id"?: string }; Returns: {
              "file_kind": string,"folder": string,"stored": boolean
            }[]
                           },
"complete_farm_setup":
{ Args: { "p_description"?: string }; Returns: {
              "address_city": string | null,
"address_state": string | null,
"address_street": string | null,
"address_zip": string | null,
"approval_status": boolean,
"approved_at": string | null,
"approved_by": string | null,
"contact_email": string | null,
"contact_person": string | null,
"contact_phone": string | null,
"created_at": string,
"description": string | null,
"farm_name": string,
"geocode_attempted_at": string | null,
"id": string,
"latitude": number | null,
"listed_status": boolean,
"located_at": string | null,
"location_precision": Database["public"]['Enums']["farm_location_precision"] | null,
"location_source": Database["public"]['Enums']["farm_location_source"] | null,
"longitude": number | null,
"profile_id": string,
"public_id": string,
"setup_at": string | null,
"show_exact_location": boolean,
"time_zone": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "farms"
        isOneToOne: true
        isSetofReturn: false
      } },
"complete_invitation":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"counting_badge_approvals":
{ Args: { "p_after": string,"p_badge_type_id": string,"p_farm_id": string }; Returns: {
              "criteria_id": string,"decided_at": string,"submission_id": string
            }[]
                           },
"criterion_has_submissions":
{ Args: { "p_criterion_id": string }; Returns: boolean
                           },
"delete_account":
{ Args: { "p_profile_id": string }; Returns: undefined
                           },
"evidence_files":
{ Args: { "p_submission_id": string }; Returns: {
              "created_at": string,"evidence_field_id": string,"file_kind": string,"file_path": string,"size_bytes": number,"upload_id": string
            }[]
                           },
"exchange_tokens_for_product":
{ Args: { "p_product_public_id": string,"p_quantity": number,"p_request_id": string,"p_token_value": number }; Returns: {
              "amount": number,"created_at": string,"exchange_id": string,"token_balance": number
            }[]
                           },
"expire_badge":
{ Args: { "p_badge_id": string,"p_reason": string }; Returns: {
              "badge_type_id": string,
"created_at": string,
"expires_at": string,
"farm_id": string,
"granted_at": string,
"id": string,
"public_id": string,
"revoked_at": string | null,
"revoked_reason": string | null,
"status": Database["public"]['Enums']["badge_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "badges"
        isOneToOne: true
        isSetofReturn: false
      } },
"expired_staging_uploads":
{ Args: { "p_limit"?: number }; Returns: {
              "file_path": string
            }[]
                           },
"farm_redemptions":
{ Args: { "p_before_created_at"?: string,"p_before_id"?: string,"p_limit"?: number,"p_waiting": boolean }; Returns: {
              "created_at": string,"exchange_id": string,"handed_over_at": string,"member_name": string,"product_name": string,"quantity": number
            }[]
                           },
"farm_review_decisions":
{ Args: { "p_submission_id": string }; Returns: {
              "decision": Database["public"]['Enums']["review_decision_outcome"],"id": string,"reason": string,"submitted_at": string
            }[]
                           },
"farm_visit_details":
{ Args: { "p_farm_public_id": string }; Returns: {
              "address_city": string,"address_state": string,"address_street": string,"address_zip": string,"contact_email": string,"contact_person": string,"contact_phone": string,"farm_name": string,"latitude": number,"longitude": number
            }[]
                           },
"farm_wallet_products":
{ Args: { "p_farm_public_id": string }; Returns: {
              "category": Database["public"]['Enums']["product_category"],"description": string,"name": string,"public_id": string,"sold_out": boolean,"token_value": number
            }[]
                           },
"farms_awaiting_approval":
{ Args: { "p_after_id"?: string,"p_after_setup_at"?: string,"p_limit"?: number }; Returns: {
              "address_city": string,"address_state": string,"address_street": string,"address_zip": string,"contact_email": string,"contact_person": string,"contact_phone": string,"description": string,"farm_name": string,"id": string,"setup_at": string,"signed_up_at": string
            }[]
                           },
"farms_needing_location":
{ Args: { "p_limit"?: number }; Returns: {
              "address_city": string,"address_state": string,"address_street": string,"address_zip": string,"id": string
            }[]
                           },
"get_public_badge":
{ Args: { "p_public_id": string }; Returns: Json
                           },
"get_public_farm":
{ Args: { "p_public_id": string }; Returns: Json
                           },
"invitation_pending":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"issue_badge_if_complete":
{ Args: { "p_badge_type_id": string,"p_farm_id": string }; Returns: {
              "badge_type_id": string,
"created_at": string,
"expires_at": string,
"farm_id": string,
"granted_at": string,
"id": string,
"public_id": string,
"revoked_at": string | null,
"revoked_reason": string | null,
"status": Database["public"]['Enums']["badge_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "badges"
        isOneToOne: true
        isSetofReturn: false
      } },
"join_volunteer_opportunity":
{ Args: { "p_opportunity_id": string,"p_terms_version": number }; Returns: {
              "cancelled_at": string | null,
"created_at": string,
"decided_at": string | null,
"decided_by": string | null,
"id": string,
"profile_id": string,
"reason_incomplete": string | null,
"signed_up_at": string,
"status": Database["public"]['Enums']["volunteer_signup_status"],
"terms_accepted_at": string,
"terms_version": number,
"updated_at": string,
"volunteer_opportunity_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "volunteer_signups"
        isOneToOne: true
        isSetofReturn: false
      } },
"last_manual_badge_change":
{ Args: { "p_badge_type_id": string,"p_farm_id": string }; Returns: string
                           },
"list_public_farms":
{ Args: { "p_after_name"?: string,"p_after_public_id"?: string,"p_badge_type_id"?: string,"p_limit"?: number,"p_product_category"?: Database["public"]['Enums']["product_category"],"p_search"?: string,"p_state"?: string }; Returns: Json
                           },
"list_volunteer_opportunities":
{ Args: { "p_after_id"?: string,"p_after_start_at"?: string,"p_farm_public_id"?: string,"p_limit"?: number }; Returns: {
              "accessibility_features": (string)[],"accessibility_info": string,"capacity": number,"completion_requirements": string,"description": string,"end_at": string,"farm_city": string,"farm_name": string,"farm_public_id": string,"farm_state": string,"farm_time_zone": string,"id": string,"is_full": boolean,"my_signup_id": string,"safety_info": string,"spots_left": number,"start_at": string,"terms_version": number,"title": string,"token_amt": number
            }[]
                           },
"mark_all_notifications_read":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"mark_notification_read":
{ Args: { "p_notification_id": string }; Returns: string
                           },
"mark_redemption_handed_over":
{ Args: { "p_exchange_id": string }; Returns: string
                           },
"my_badge_progress":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_notifications":
{ Args: { "p_before_created_at"?: string,"p_before_id"?: string,"p_limit"?: number }; Returns: {
              "changed_fields": (string)[],"created_at": string,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"message": string,"read_at": string,"title": string,"volunteer_opportunity_id": string
            }[]
                           },
"my_token_balances":
{ Args: Record<PropertyKey, never>; Returns: {
              "farm_city": string,"farm_name": string,"farm_public_id": string,"farm_state": string,"token_balance": number
            }[]
                           },
"my_token_history":
{ Args: { "p_before_created_at"?: string,"p_before_id"?: string,"p_limit"?: number }; Returns: {
              "amount": number,"created_at": string,"farm_name": string,"farm_public_id": string,"handed_over_at": string,"id": string,"kind": Database["public"]['Enums']["token_transaction_kind"],"opportunity_title": string,"product_name": string,"quantity": number
            }[]
                           },
"my_volunteer_opportunities":
{ Args: { "p_before_id"?: string,"p_before_start_at"?: string,"p_limit"?: number }; Returns: {
              "accessibility_features": (string)[],"accessibility_info": string,"cancelled_at": string,"cancelled_reason": string,"capacity": number,"completion_requirements": string,"created_at": string,"deletable": boolean,"description": string,"end_at": string,"id": string,"safety_info": string,"spots_taken": number,"start_at": string,"status": Database["public"]['Enums']["volunteer_opportunity_status"],"terms_locked": boolean,"terms_version": number,"title": string,"token_amt": number,"updated_at": string
            }[]
                           },
"my_volunteer_signups":
{ Args: { "p_before_id"?: string,"p_before_start_at"?: string,"p_limit"?: number }; Returns: {
              "decided_at": string,"end_at": string,"farm_city": string,"farm_name": string,"farm_public_id": string,"farm_state": string,"farm_time_zone": string,"id": string,"opportunity_cancelled_at": string,"opportunity_cancelled_reason": string,"opportunity_id": string,"opportunity_status": Database["public"]['Enums']["volunteer_opportunity_status"],"reason_incomplete": string,"signed_up_at": string,"start_at": string,"status": Database["public"]['Enums']["volunteer_signup_status"],"terms_accepted_at": string,"terms_version": number,"title": string,"token_amt": number,"tokens_earned": number
            }[]
                           },
"opportunity_volunteers":
{ Args: { "p_opportunity_id": string }; Returns: {
              "decided_at": string,"name": string,"signed_up_at": string,"signup_id": string,"status": Database["public"]['Enums']["volunteer_signup_status"],"terms_accepted_at": string,"terms_version": number
            }[]
                           },
"orphaned_evidence_files":
{ Args: { "p_limit"?: number }; Returns: {
              "file_path": string
            }[]
                           },
"prepare_invitation":
{ Args: { "p_email": string,"p_invited_by": string,"p_name": string,"p_role": Database["public"]['Enums']["user_role"] }; Returns: {
              "accepted_at": string | null,
"created_at": string,
"email": string,
"expires_at": string,
"id": string,
"invited_by": string | null,
"name": string,
"revoked_at": string | null,
"role": Database["public"]['Enums']["user_role"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "invitations"
        isOneToOne: true
        isSetofReturn: false
      } },
"record_farm_geocode":
{ Args: { "p_city": string,"p_farm_id": string,"p_latitude"?: number,"p_longitude"?: number,"p_precision"?: Database["public"]['Enums']["farm_location_precision"],"p_state": string,"p_street": string,"p_zip": string }; Returns: boolean
                           },
"record_review_decision":
{ Args: { "p_decision": Database["public"]['Enums']["review_decision_outcome"],"p_reason"?: string,"p_submission_id": string }; Returns: {
              "created_at": string,
"decision": Database["public"]['Enums']["review_decision_outcome"],
"evidence_submission_id": string,
"id": string,
"reason": string | null,
"reviewer_id": string,
"submitted_at": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "review_decisions"
        isOneToOne: true
        isSetofReturn: false
      } },
"release_review":
{ Args: { "p_submission_id": string }; Returns: undefined
                           },
"request_evidence_cleanup":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"request_farm_geocoding":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"restore_invitation":
{ Args: { "p_accepted_at": string,"p_expires_at": string,"p_invitation_id": string,"p_invited_by": string,"p_name": string,"p_revoked_at": string,"p_role": Database["public"]['Enums']["user_role"] }; Returns: undefined
                           },
"review_holders":
{ Args: { "p_submission_ids": (string)[] }; Returns: {
              "evidence_submission_id": string,"reviewer_id": string,"reviewer_name": string
            }[]
                           },
"revoke_badge":
{ Args: { "p_badge_id": string,"p_reason": string }; Returns: {
              "badge_type_id": string,
"created_at": string,
"expires_at": string,
"farm_id": string,
"granted_at": string,
"id": string,
"public_id": string,
"revoked_at": string | null,
"revoked_reason": string | null,
"status": Database["public"]['Enums']["badge_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "badges"
        isOneToOne: true
        isSetofReturn: false
      } },
"revoke_invitation":
{ Args: { "p_invitation_id": string,"p_revoked_by": string }; Returns: string
                           },
"save_badge_type":
{ Args: { "p_badge_type_id": string,"p_description": string,"p_duration_months": number,"p_icon": string,"p_name": string }; Returns: string
                           },
"save_criterion":
{ Args: { "p_badge_type_id": string,"p_criterion_id": string,"p_description": string,"p_fields": Json,"p_name": string,"p_rubric": string }; Returns: string
                           },
"set_badge_type_active":
{ Args: { "p_active": boolean,"p_badge_type_id": string }; Returns: string
                           },
"set_criterion_active":
{ Args: { "p_active": boolean,"p_criterion_id": string }; Returns: string
                           },
"set_farm_location":
{ Args: { "p_latitude": number,"p_longitude": number }; Returns: {
              "latitude": number,"located_at": string,"location_precision": Database["public"]['Enums']["farm_location_precision"],"location_source": Database["public"]['Enums']["farm_location_source"],"longitude": number
            }[]
                           },
"set_reviewer_access":
{ Args: { "p_enabled": boolean,"p_profile_id": string }; Returns: {
              "disabled_at": string,"released_reviews": number
            }[]
                           },
"start_review":
{ Args: { "p_submission_id": string }; Returns: {
              "created_at": string,
"decision": Database["public"]['Enums']["review_decision_outcome"],
"evidence_submission_id": string,
"id": string,
"reason": string | null,
"reviewer_id": string,
"submitted_at": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "review_decisions"
        isOneToOne: true
        isSetofReturn: false
      } },
"submission_farm_details":
{ Args: { "p_submission_ids": (string)[] }; Returns: {
              "address_city": string,"address_state": string,"evidence_submission_id": string,"farm_name": string
            }[]
                           },
"submit_evidence":
{ Args: { "p_submission_id": string }; Returns: {
              "created_at": string,
"criteria_id": string,
"criteria_version": number | null,
"farm_id": string,
"id": string,
"status": Database["public"]['Enums']["evidence_submission_status"],
"submitted_at": string | null,
"summary": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "evidence_submissions"
        isOneToOne: true
        isSetofReturn: false
      } },
"time_zone_for_state":
{ Args: { "p_state": string }; Returns: string
                           },
"unread_notification_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"verify_volunteer_completion":
{ Args: { "p_outcome": Database["public"]['Enums']["volunteer_signup_status"],"p_reason"?: string,"p_signup_id": string }; Returns: {
              "cancelled_at": string | null,
"created_at": string,
"decided_at": string | null,
"decided_by": string | null,
"id": string,
"profile_id": string,
"reason_incomplete": string | null,
"signed_up_at": string,
"status": Database["public"]['Enums']["volunteer_signup_status"],
"terms_accepted_at": string,
"terms_version": number,
"updated_at": string,
"volunteer_opportunity_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "volunteer_signups"
        isOneToOne: true
        isSetofReturn: false
      } },
"volunteer_opportunity_terms_version":
{ Args: { "p_opportunity_id": string,"p_version": number }; Returns: {
              "accessibility_features": (string)[],
"accessibility_info": string | null,
"completion_requirements": string | null,
"created_at": string,
"end_at": string,
"safety_info": string | null,
"start_at": string,
"token_amt": number,
"version": number,
"volunteer_opportunity_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "volunteer_opportunity_terms"
        isOneToOne: true
        isSetofReturn: false
      } },
"withdraw_volunteer_signup":
{ Args: { "p_signup_id": string }; Returns: {
              "cancelled_at": string | null,
"created_at": string,
"decided_at": string | null,
"decided_by": string | null,
"id": string,
"profile_id": string,
"reason_incomplete": string | null,
"signed_up_at": string,
"status": Database["public"]['Enums']["volunteer_signup_status"],
"terms_accepted_at": string,
"terms_version": number,
"updated_at": string,
"volunteer_opportunity_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "volunteer_signups"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "badge_status": "valid"|"revoked","consent_type": "data_collection_consent","evidence_field_type": "image"|"file"|"date"|"text","evidence_submission_status": "draft"|"submitted"|"needs_clarification"|"approved"|"rejected","farm_location_precision": "address"|"zip"|"farm","farm_location_source": "geocoded"|"farm","notification_kind": "volunteer_opportunity_changed"|"volunteer_opportunity_cancelled","product_category": "vegetables"|"fruits"|"grains"|"dairy"|"eggs"|"honey"|"herbs"|"flowers"|"meat"|"poultry"|"other","review_decision_outcome": "approved"|"rejected"|"requires_clarification"|"in_progress","token_transaction_kind": "credit"|"exchange"|"correction","user_role": "farm"|"community_member"|"reviewer"|"admin","volunteer_opportunity_status": "accepting_volunteers"|"not_accepting_volunteers","volunteer_signup_status": "signed_up"|"cancelled"|"complete"|"incomplete"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "badge_status": ["valid", "revoked"],"consent_type": ["data_collection_consent"],"evidence_field_type": ["image", "file", "date", "text"],"evidence_submission_status": ["draft", "submitted", "needs_clarification", "approved", "rejected"],"farm_location_precision": ["address", "zip", "farm"],"farm_location_source": ["geocoded", "farm"],"notification_kind": ["volunteer_opportunity_changed", "volunteer_opportunity_cancelled"],"product_category": ["vegetables", "fruits", "grains", "dairy", "eggs", "honey", "herbs", "flowers", "meat", "poultry", "other"],"review_decision_outcome": ["approved", "rejected", "requires_clarification", "in_progress"],"token_transaction_kind": ["credit", "exchange", "correction"],"user_role": ["farm", "community_member", "reviewer", "admin"],"volunteer_opportunity_status": ["accepting_volunteers", "not_accepting_volunteers"],"volunteer_signup_status": ["signed_up", "cancelled", "complete", "incomplete"]
          }
        }
} as const
