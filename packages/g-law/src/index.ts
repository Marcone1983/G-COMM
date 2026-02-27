/**
 * @g-comm/g-law
 * ==============
 * G-LAW: Gate Sistemico di Compliance
 * 
 * "G-LAW non è un modulo aggiunto, è un gate sistemico."
 * 
 * Ogni azione del sistema passa attraverso G-LAW prima dell'esecuzione.
 * G-LAW valida, approva o blocca, e registra tutto nell'audit trail.
 * 
 * Tre componenti:
 * - Pre-Execution Validator: Valida ogni azione prima dell'esecuzione
 * - Audit Trail: Registro immutabile di ogni decisione
 * - Policy Manager: Gestione delle regole di compliance
 */

// Pre-Execution Validator
export { validateAction, addToBlacklist, removeFromBlacklist } from "./pre-execution";

// Audit Trail
export { queryAuditTrail, getAuditSummary, exportAuditTrailCSV } from "./audit-trail";
export type { AuditQueryParams, AuditSummary } from "./audit-trail";

// Policy Manager
export { getActivePolicies, createPolicy, updatePolicy, deactivatePolicy } from "./policies";
