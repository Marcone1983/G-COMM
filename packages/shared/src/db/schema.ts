/**
 * G-COMM Unified Database Schema
 * ================================
 * Database Unico Condiviso — Il cuore dell'invenzione.
 * 
 * Questo schema è condiviso tra TUTTI i moduli di G-COMM:
 * - G-PRESS: Redazione Digitale Autonoma
 * - G-CALL: Ecosistema Vocale Autonomo
 * - G-LAW: Gate Sistemico di Compliance
 * - Orchestrator: Cervello Centrale
 * 
 * Ogni evento diventa conoscenza comune.
 * Le interazioni di G-PRESS migliorano la profilazione per G-CALL, e viceversa.
 * 
 * Database: Cloudflare D1 (SQLite)
 */

// ============================================
// SEZIONE 1: TABELLE CONDIVISE (CROSS-MODULE)
// ============================================

/**
 * Contatti Unificati — Il database cognitivo unico
 * Ogni contatto è visibile e arricchito da TUTTI i moduli.
 * G-PRESS traccia le email, G-CALL traccia le chiamate,
 * e il ranking è calcolato incrociando TUTTI i dati.
 */
export const SQL_CREATE_CONTACTS = `
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Identità
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT,
  -- Profilo professionale
  outlet TEXT,
  position TEXT,
  category TEXT DEFAULT 'general',
  country TEXT DEFAULT 'IT',
  city TEXT,
  -- Social
  twitter TEXT,
  linkedin TEXT,
  -- Stato
  verified INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  is_vip INTEGER DEFAULT 0,
  is_blacklisted INTEGER DEFAULT 0,
  -- Ranking Unificato (calcolato dall'Orchestrator)
  unified_score REAL DEFAULT 0,
  tier TEXT DEFAULT 'C',
  -- Metriche G-PRESS
  press_emails_sent INTEGER DEFAULT 0,
  press_emails_opened INTEGER DEFAULT 0,
  press_emails_clicked INTEGER DEFAULT 0,
  press_last_contacted TEXT,
  press_response_rate REAL DEFAULT 0,
  -- Metriche G-CALL
  call_attempts INTEGER DEFAULT 0,
  call_connected INTEGER DEFAULT 0,
  call_avg_duration_sec INTEGER DEFAULT 0,
  call_sentiment_avg REAL DEFAULT 0,
  call_last_contacted TEXT,
  call_appointments_booked INTEGER DEFAULT 0,
  -- Lead Score (0-100, calcolato dall'Orchestrator)
  lead_score INTEGER DEFAULT 0,
  -- Metadata
  source TEXT DEFAULT 'manual',
  notes TEXT,
  tags TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Knowledge Base — La memoria del sistema
 * Documenti proprietari da cui TUTTA l'AI genera contenuti.
 * Perimetro informativo chiuso e controllato.
 */
export const SQL_CREATE_KNOWLEDGE_DOCUMENTS = `
CREATE TABLE IF NOT EXISTS knowledge_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  type TEXT DEFAULT 'document',
  category TEXT,
  tags TEXT,
  -- Usato da quali moduli
  used_by_press INTEGER DEFAULT 1,
  used_by_call INTEGER DEFAULT 1,
  -- Metadata
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * App Settings — Configurazione globale del sistema
 */
export const SQL_CREATE_APP_SETTINGS = `
CREATE TABLE IF NOT EXISTS app_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  value TEXT,
  module TEXT DEFAULT 'global',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

// ============================================
// SEZIONE 2: TABELLE G-PRESS
// ============================================

/**
 * Press Releases — Comunicati stampa generati e inviati
 */
export const SQL_CREATE_PRESS_RELEASES = `
CREATE TABLE IF NOT EXISTS press_releases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  subject TEXT,
  subtitle TEXT,
  category TEXT DEFAULT 'general',
  status TEXT DEFAULT 'draft',
  boilerplate TEXT,
  -- Metriche
  recipients_count INTEGER DEFAULT 0,
  open_count INTEGER DEFAULT 0,
  click_count INTEGER DEFAULT 0,
  -- Autopilot
  is_autopilot INTEGER DEFAULT 0,
  -- Scheduling
  scheduled_at TEXT,
  sent_at TEXT,
  -- Quality Score (assegnato dal Caporedattore AI)
  quality_score INTEGER DEFAULT 0,
  -- Metadata
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Email Tracking — Tracciamento aperture, click, bounce
 */
export const SQL_CREATE_EMAIL_TRACKING = `
CREATE TABLE IF NOT EXISTS email_tracking (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  press_release_id INTEGER,
  contact_id INTEGER,
  journalist_email TEXT NOT NULL,
  journalist_name TEXT,
  event_type TEXT NOT NULL,
  event_data TEXT,
  resend_email_id TEXT,
  user_agent TEXT,
  ip_address TEXT,
  country TEXT,
  city TEXT,
  clicked_url TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (contact_id) REFERENCES contacts(id)
)`;

/**
 * Autopilot State — Stato persistente dell'autopilota G-PRESS
 */
export const SQL_CREATE_AUTOPILOT_STATE = `
CREATE TABLE IF NOT EXISTS autopilot_state (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  is_active INTEGER DEFAULT 0,
  trends_analyzed INTEGER DEFAULT 0,
  articles_generated INTEGER DEFAULT 0,
  articles_sent INTEGER DEFAULT 0,
  total_emails_sent INTEGER DEFAULT 0,
  pending_article_id TEXT,
  pending_article_data TEXT,
  last_run TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Successful Articles Cache — Articoli ad alte performance per riutilizzo
 */
export const SQL_CREATE_SUCCESSFUL_ARTICLES = `
CREATE TABLE IF NOT EXISTS successful_articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  subject TEXT,
  category TEXT,
  open_rate REAL DEFAULT 0,
  click_rate REAL DEFAULT 0,
  keywords TEXT,
  times_reused INTEGER DEFAULT 0,
  last_reused_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Send Patterns — Pattern di invio appresi (Learning System)
 */
export const SQL_CREATE_SEND_PATTERNS = `
CREATE TABLE IF NOT EXISTS send_patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  country TEXT,
  category TEXT,
  best_hour INTEGER,
  best_day INTEGER,
  avg_open_rate REAL DEFAULT 0,
  avg_click_rate REAL DEFAULT 0,
  sample_size INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Journalist Rankings — Ranking dinamico dei giornalisti
 */
export const SQL_CREATE_JOURNALIST_RANKINGS = `
CREATE TABLE IF NOT EXISTS journalist_rankings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER,
  journalist_email TEXT NOT NULL UNIQUE,
  journalist_name TEXT,
  tier TEXT DEFAULT 'C',
  engagement_score REAL DEFAULT 0,
  opens INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  total_sent INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (contact_id) REFERENCES contacts(id)
)`;

/**
 * Email Templates — Template email personalizzabili
 */
export const SQL_CREATE_EMAIL_TEMPLATES = `
CREATE TABLE IF NOT EXISTS email_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  subject TEXT,
  content TEXT NOT NULL,
  is_default INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Follow-up Sequences — Sequenze di follow-up automatiche
 */
export const SQL_CREATE_FOLLOWUP_SEQUENCES = `
CREATE TABLE IF NOT EXISTS followup_sequences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER,
  journalist_email TEXT NOT NULL,
  original_subject TEXT NOT NULL,
  original_content TEXT,
  step INTEGER DEFAULT 1,
  next_send_at TEXT,
  status TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (contact_id) REFERENCES contacts(id)
)`;

/**
 * Fine-tuning Q&A — Dati per il training AI
 */
export const SQL_CREATE_FINETUNING_QA = `
CREATE TABLE IF NOT EXISTS finetuning_qa (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Training Examples — Esempi di training per AI
 */
export const SQL_CREATE_TRAINING_EXAMPLES = `
CREATE TABLE IF NOT EXISTS training_examples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prompt TEXT NOT NULL,
  completion TEXT NOT NULL,
  category TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

// ============================================
// SEZIONE 3: TABELLE G-CALL
// ============================================

/**
 * Call Campaigns — Campagne di chiamate outbound
 */
export const SQL_CREATE_CALL_CAMPAIGNS = `
CREATE TABLE IF NOT EXISTS call_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'draft',
  -- Configurazione
  script_template TEXT,
  objective TEXT,
  max_calls_per_day INTEGER DEFAULT 50,
  -- Finestre orarie (rispettate da G-LAW)
  window_start TEXT DEFAULT '09:00',
  window_end TEXT DEFAULT '18:00',
  timezone TEXT DEFAULT 'Europe/Rome',
  -- Metriche
  total_contacts INTEGER DEFAULT 0,
  calls_made INTEGER DEFAULT 0,
  calls_connected INTEGER DEFAULT 0,
  appointments_booked INTEGER DEFAULT 0,
  -- Scheduling
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Call Logs — Log strutturato di ogni chiamata (Audit Log Vocale)
 */
export const SQL_CREATE_CALL_LOGS = `
CREATE TABLE IF NOT EXISTS call_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER,
  contact_id INTEGER,
  -- Dettagli chiamata
  phone_number TEXT NOT NULL,
  direction TEXT DEFAULT 'outbound',
  status TEXT DEFAULT 'initiated',
  duration_seconds INTEGER DEFAULT 0,
  -- AI Analysis
  transcript TEXT,
  summary TEXT,
  sentiment TEXT DEFAULT 'neutral',
  sentiment_score REAL DEFAULT 0,
  objections_detected TEXT,
  topics_discussed TEXT,
  -- Esito
  outcome TEXT DEFAULT 'no_answer',
  next_action TEXT,
  appointment_date TEXT,
  -- G-LAW Compliance
  glaw_approved INTEGER DEFAULT 0,
  glaw_audit_id INTEGER,
  -- Metadata
  started_at TEXT,
  ended_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (campaign_id) REFERENCES call_campaigns(id),
  FOREIGN KEY (contact_id) REFERENCES contacts(id)
)`;

/**
 * Call Scripts — Script dinamici per le chiamate
 */
export const SQL_CREATE_CALL_SCRIPTS = `
CREATE TABLE IF NOT EXISTS call_scripts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  -- Struttura dello script
  opening TEXT NOT NULL,
  value_proposition TEXT,
  objection_handlers TEXT,
  closing TEXT,
  -- Knowledge Base vincolata
  knowledge_doc_ids TEXT,
  -- Metriche
  times_used INTEGER DEFAULT 0,
  avg_success_rate REAL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

// ============================================
// SEZIONE 4: TABELLE G-LAW (Compliance Engine)
// ============================================

/**
 * G-LAW Audit Trail — Registro immutabile di OGNI azione del sistema
 * Ogni azione approvata o bloccata genera un record qui.
 */
export const SQL_CREATE_GLAW_AUDIT_TRAIL = `
CREATE TABLE IF NOT EXISTS glaw_audit_trail (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Azione
  module TEXT NOT NULL,
  action_type TEXT NOT NULL,
  action_description TEXT,
  -- Target
  target_contact_id INTEGER,
  target_email TEXT,
  target_phone TEXT,
  -- Decisione
  decision TEXT NOT NULL,
  reason TEXT,
  rule_applied TEXT,
  -- Contesto
  request_data TEXT,
  -- Timestamp
  decided_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (target_contact_id) REFERENCES contacts(id)
)`;

/**
 * G-LAW Policies — Regole di compliance configurabili
 */
export const SQL_CREATE_GLAW_POLICIES = `
CREATE TABLE IF NOT EXISTS glaw_policies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  -- Configurazione
  module TEXT DEFAULT 'all',
  rule_type TEXT NOT NULL,
  rule_config TEXT NOT NULL,
  -- Stato
  is_active INTEGER DEFAULT 1,
  priority INTEGER DEFAULT 100,
  -- Metadata
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * G-LAW Blacklist — Lista nera globale (cross-module)
 */
export const SQL_CREATE_GLAW_BLACKLIST = `
CREATE TABLE IF NOT EXISTS glaw_blacklist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER,
  email TEXT,
  phone TEXT,
  reason TEXT NOT NULL,
  blocked_by TEXT DEFAULT 'manual',
  -- Validità
  expires_at TEXT,
  is_permanent INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (contact_id) REFERENCES contacts(id)
)`;

/**
 * G-LAW Rate Limits — Limiti di frequenza per contatto
 */
export const SQL_CREATE_GLAW_RATE_LIMITS = `
CREATE TABLE IF NOT EXISTS glaw_rate_limits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER NOT NULL,
  module TEXT NOT NULL,
  action_type TEXT NOT NULL,
  -- Conteggio
  count_today INTEGER DEFAULT 0,
  count_this_week INTEGER DEFAULT 0,
  count_this_month INTEGER DEFAULT 0,
  last_action_at TEXT,
  -- Reset
  daily_reset_at TEXT,
  weekly_reset_at TEXT,
  monthly_reset_at TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (contact_id) REFERENCES contacts(id)
)`;

// ============================================
// SEZIONE 5: TABELLE ORCHESTRATOR
// ============================================

/**
 * Orchestrator Tasks — Task schedulati e ricorrenti
 */
export const SQL_CREATE_ORCHESTRATOR_TASKS = `
CREATE TABLE IF NOT EXISTS orchestrator_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  -- Scheduling
  task_type TEXT NOT NULL,
  cron_expression TEXT,
  interval_seconds INTEGER,
  -- Target
  target_module TEXT NOT NULL,
  target_action TEXT NOT NULL,
  target_params TEXT,
  -- Stato
  status TEXT DEFAULT 'active',
  last_run_at TEXT,
  last_result TEXT,
  next_run_at TEXT,
  run_count INTEGER DEFAULT 0,
  error_count INTEGER DEFAULT 0,
  -- Metadata
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

/**
 * Orchestrator Convergence Log — Log dell'apprendimento incrociato
 * Registra quando un evento in un modulo migliora un altro modulo.
 */
export const SQL_CREATE_CONVERGENCE_LOG = `
CREATE TABLE IF NOT EXISTS convergence_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Evento sorgente
  source_module TEXT NOT NULL,
  source_event_type TEXT NOT NULL,
  source_event_id INTEGER,
  -- Azione di convergenza
  target_module TEXT NOT NULL,
  action_taken TEXT NOT NULL,
  -- Impatto
  contact_id INTEGER,
  score_change REAL DEFAULT 0,
  description TEXT,
  -- Metadata
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (contact_id) REFERENCES contacts(id)
)`;

/**
 * HITL Queue — Coda di approvazione Human-in-the-Loop
 * Ogni azione che richiede l'approvazione del fondatore.
 */
export const SQL_CREATE_HITL_QUEUE = `
CREATE TABLE IF NOT EXISTS hitl_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Richiesta
  module TEXT NOT NULL,
  action_type TEXT NOT NULL,
  action_description TEXT NOT NULL,
  action_data TEXT,
  -- Priorità
  priority TEXT DEFAULT 'normal',
  -- Stato
  status TEXT DEFAULT 'pending',
  decided_by TEXT,
  decision TEXT,
  decision_notes TEXT,
  decided_at TEXT,
  -- Timeout
  expires_at TEXT,
  -- Metadata
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)`;

// ============================================
// FUNZIONE DI INIZIALIZZAZIONE COMPLETA
// ============================================

/**
 * Lista di TUTTE le tabelle del sistema G-COMM.
 * L'ordine è importante per le foreign key.
 */
export const ALL_TABLES = [
  // 1. Tabelle condivise
  SQL_CREATE_CONTACTS,
  SQL_CREATE_KNOWLEDGE_DOCUMENTS,
  SQL_CREATE_APP_SETTINGS,
  // 2. Tabelle G-PRESS
  SQL_CREATE_PRESS_RELEASES,
  SQL_CREATE_EMAIL_TRACKING,
  SQL_CREATE_AUTOPILOT_STATE,
  SQL_CREATE_SUCCESSFUL_ARTICLES,
  SQL_CREATE_SEND_PATTERNS,
  SQL_CREATE_JOURNALIST_RANKINGS,
  SQL_CREATE_EMAIL_TEMPLATES,
  SQL_CREATE_FOLLOWUP_SEQUENCES,
  SQL_CREATE_FINETUNING_QA,
  SQL_CREATE_TRAINING_EXAMPLES,
  // 3. Tabelle G-CALL
  SQL_CREATE_CALL_CAMPAIGNS,
  SQL_CREATE_CALL_LOGS,
  SQL_CREATE_CALL_SCRIPTS,
  // 4. Tabelle G-LAW
  SQL_CREATE_GLAW_AUDIT_TRAIL,
  SQL_CREATE_GLAW_POLICIES,
  SQL_CREATE_GLAW_BLACKLIST,
  SQL_CREATE_GLAW_RATE_LIMITS,
  // 5. Tabelle Orchestrator
  SQL_CREATE_ORCHESTRATOR_TASKS,
  SQL_CREATE_CONVERGENCE_LOG,
  SQL_CREATE_HITL_QUEUE,
];
