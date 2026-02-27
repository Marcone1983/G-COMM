/**
 * @g-comm/shared
 * ===============
 * Package condiviso del sistema G-COMM.
 * 
 * Esporta:
 * - Database client (D1)
 * - Schema del database
 * - Tipi TypeScript
 * - Utilità condivise
 */

// Database
export { GCommD1Client, getDb } from "./db/client";
export type { D1Config, D1QueryResult } from "./db/client";
export { ALL_TABLES } from "./db/schema";

// Types
export type {
  GCommModule,
  Contact,
  PressRelease,
  EmailTrackingEvent,
  AutopilotState,
  CallCampaign,
  CallLog,
  CallSentiment,
  CallOutcome,
  GLawAuditEntry,
  GLawPolicy,
  GLawValidationRequest,
  GLawValidationResult,
  OrchestratorTask,
  ConvergenceEvent,
  HITLRequest,
  KnowledgeDocument,
} from "./types";

// Utilities
export {
  GCommLogger,
  now,
  isWithinSendingWindow,
  calculateLeadScore,
  calculateTier,
  delay,
  retryWithBackoff,
} from "./utils";
