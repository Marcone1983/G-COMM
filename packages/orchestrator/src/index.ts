/**
 * @g-comm/orchestrator
 * =====================
 * G-COMM Orchestrator: Il Direttore d'Orchestra Strategico
 * 
 * Coordina tutti i moduli del sistema G-COMM:
 * - Scheduler: Gestisce i task schedulati e ricorrenti
 * - HITL: Coda di approvazione Human-in-the-Loop per il fondatore
 * - Convergence: Motore di apprendimento incrociato tra i moduli
 */

// Scheduler
export { registerTask, runSchedulerCycle, initializeDefaultTasks } from "./scheduler";

// HITL (Human-in-the-Loop)
export {
  requestApproval,
  approveRequest,
  rejectRequest,
  getPendingRequests,
  expireOldRequests,
  getHITLStats,
} from "./hitl";

// Convergence Engine
export { processConvergenceEvent, getConvergenceStats } from "./convergence";
export type { ConvergenceRule } from "./convergence";
