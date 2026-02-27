/**
 * G-COMM Shared Types
 * ====================
 * Tipi TypeScript condivisi tra tutti i moduli di G-COMM.
 */

// ============================================
// MODULI
// ============================================

export type GCommModule = "g-press" | "g-call" | "g-law" | "orchestrator";

// ============================================
// CONTATTI (Database Unico)
// ============================================

export interface Contact {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  outlet?: string;
  position?: string;
  category: string;
  country: string;
  city?: string;
  twitter?: string;
  linkedin?: string;
  verified: boolean;
  is_active: boolean;
  is_vip: boolean;
  is_blacklisted: boolean;
  unified_score: number;
  tier: "S" | "A" | "B" | "C" | "D";
  // G-PRESS metrics
  press_emails_sent: number;
  press_emails_opened: number;
  press_emails_clicked: number;
  press_last_contacted?: string;
  press_response_rate: number;
  // G-CALL metrics
  call_attempts: number;
  call_connected: number;
  call_avg_duration_sec: number;
  call_sentiment_avg: number;
  call_last_contacted?: string;
  call_appointments_booked: number;
  // Lead Score
  lead_score: number;
  // Meta
  source: string;
  notes?: string;
  tags?: string;
  created_at: string;
  updated_at: string;
}

// ============================================
// G-PRESS
// ============================================

export interface PressRelease {
  id: number;
  title: string;
  content: string;
  subject?: string;
  subtitle?: string;
  category: string;
  status: "draft" | "scheduled" | "sending" | "sent" | "failed";
  quality_score: number;
  recipients_count: number;
  open_count: number;
  click_count: number;
  is_autopilot: boolean;
  scheduled_at?: string;
  sent_at?: string;
  created_at: string;
  updated_at: string;
}

export interface EmailTrackingEvent {
  id: number;
  press_release_id?: number;
  contact_id?: number;
  journalist_email: string;
  journalist_name?: string;
  event_type: "sent" | "delivered" | "opened" | "clicked" | "bounced" | "complained" | "unsubscribed";
  event_data?: string;
  resend_email_id?: string;
  created_at: string;
}

export interface AutopilotState {
  id: number;
  is_active: boolean;
  trends_analyzed: number;
  articles_generated: number;
  articles_sent: number;
  total_emails_sent: number;
  pending_article_id?: string;
  pending_article_data?: string;
  last_run?: string;
  updated_at: string;
}

// ============================================
// G-CALL
// ============================================

export interface CallCampaign {
  id: number;
  name: string;
  description?: string;
  status: "draft" | "active" | "paused" | "completed" | "cancelled";
  script_template?: string;
  objective?: string;
  max_calls_per_day: number;
  window_start: string;
  window_end: string;
  timezone: string;
  total_contacts: number;
  calls_made: number;
  calls_connected: number;
  appointments_booked: number;
  started_at?: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface CallLog {
  id: number;
  campaign_id?: number;
  contact_id?: number;
  phone_number: string;
  direction: "outbound" | "inbound";
  status: "initiated" | "ringing" | "connected" | "completed" | "failed" | "no_answer" | "busy";
  duration_seconds: number;
  transcript?: string;
  summary?: string;
  sentiment: "positive" | "neutral" | "negative";
  sentiment_score: number;
  objections_detected?: string;
  topics_discussed?: string;
  outcome: "no_answer" | "voicemail" | "callback" | "interested" | "not_interested" | "appointment" | "do_not_call";
  next_action?: string;
  appointment_date?: string;
  glaw_approved: boolean;
  glaw_audit_id?: number;
  started_at?: string;
  ended_at?: string;
  created_at: string;
}

export type CallSentiment = "positive" | "neutral" | "negative";
export type CallOutcome = "no_answer" | "voicemail" | "callback" | "interested" | "not_interested" | "appointment" | "do_not_call";

// ============================================
// G-LAW
// ============================================

export interface GLawAuditEntry {
  id: number;
  module: GCommModule;
  action_type: string;
  action_description?: string;
  target_contact_id?: number;
  target_email?: string;
  target_phone?: string;
  decision: "approved" | "blocked" | "flagged";
  reason?: string;
  rule_applied?: string;
  request_data?: string;
  decided_at: string;
}

export interface GLawPolicy {
  id: number;
  name: string;
  description?: string;
  module: GCommModule | "all";
  rule_type: "rate_limit" | "time_window" | "blacklist" | "content_policy" | "custom";
  rule_config: string;
  is_active: boolean;
  priority: number;
  created_at: string;
  updated_at: string;
}

export interface GLawValidationRequest {
  module: GCommModule;
  action_type: string;
  action_description: string;
  target_contact_id?: number;
  target_email?: string;
  target_phone?: string;
  request_data?: Record<string, any>;
}

export interface GLawValidationResult {
  approved: boolean;
  reason: string;
  rules_checked: string[];
  audit_id: number;
}

// ============================================
// ORCHESTRATOR
// ============================================

export interface OrchestratorTask {
  id: number;
  name: string;
  description?: string;
  task_type: "cron" | "interval" | "one_time" | "event_driven";
  cron_expression?: string;
  interval_seconds?: number;
  target_module: GCommModule;
  target_action: string;
  target_params?: string;
  status: "active" | "paused" | "completed" | "failed";
  last_run_at?: string;
  last_result?: string;
  next_run_at?: string;
  run_count: number;
  error_count: number;
  created_at: string;
  updated_at: string;
}

export interface ConvergenceEvent {
  id: number;
  source_module: GCommModule;
  source_event_type: string;
  source_event_id?: number;
  target_module: GCommModule;
  action_taken: string;
  contact_id?: number;
  score_change: number;
  description?: string;
  created_at: string;
}

export interface HITLRequest {
  id: number;
  module: GCommModule;
  action_type: string;
  action_description: string;
  action_data?: string;
  priority: "low" | "normal" | "high" | "critical";
  status: "pending" | "approved" | "rejected" | "expired";
  decided_by?: string;
  decision?: string;
  decision_notes?: string;
  decided_at?: string;
  expires_at?: string;
  created_at: string;
}

// ============================================
// KNOWLEDGE BASE
// ============================================

export interface KnowledgeDocument {
  id: number;
  title: string;
  content: string;
  type: string;
  category?: string;
  tags?: string;
  used_by_press: boolean;
  used_by_call: boolean;
  created_at: string;
  updated_at: string;
}
