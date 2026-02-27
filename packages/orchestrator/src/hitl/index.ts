/**
 * G-COMM Orchestrator — Human-in-the-Loop (HITL)
 * =================================================
 * Gestisce la coda di approvazione per il fondatore.
 * 
 * Ogni azione che supera una soglia di rischio o importanza
 * viene messa in coda per l'approvazione umana.
 * 
 * "Il fondatore resta sempre il decisore finale."
 */

import { getDb, GCommLogger, now, type HITLRequest, type GCommModule } from "@g-comm/shared";

const logger = new GCommLogger("Orchestrator:HITL");

/**
 * Crea una richiesta di approvazione HITL.
 */
export async function requestApproval(params: {
  module: GCommModule;
  action_type: string;
  action_description: string;
  action_data?: Record<string, any>;
  priority?: "low" | "normal" | "high" | "critical";
  expires_hours?: number;
}): Promise<number | null> {
  logger.info(`HITL approval requested: ${params.module}/${params.action_type}`, {
    priority: params.priority || "normal",
  });

  const db = getDb();

  const expiresAt = params.expires_hours
    ? new Date(Date.now() + params.expires_hours * 60 * 60 * 1000).toISOString()
    : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // Default: 24 ore

  return db.insert("hitl_queue", {
    module: params.module,
    action_type: params.action_type,
    action_description: params.action_description,
    action_data: params.action_data ? JSON.stringify(params.action_data) : null,
    priority: params.priority || "normal",
    status: "pending",
    expires_at: expiresAt,
    created_at: now(),
  });
}

/**
 * Approva una richiesta HITL.
 */
export async function approveRequest(requestId: number, notes?: string): Promise<boolean> {
  logger.info(`HITL request ${requestId} APPROVED`);

  const db = getDb();
  return db.update("hitl_queue", requestId, {
    status: "approved",
    decided_by: "founder",
    decision: "approved",
    decision_notes: notes || "",
    decided_at: now(),
  });
}

/**
 * Rifiuta una richiesta HITL.
 */
export async function rejectRequest(requestId: number, notes?: string): Promise<boolean> {
  logger.info(`HITL request ${requestId} REJECTED`);

  const db = getDb();
  return db.update("hitl_queue", requestId, {
    status: "rejected",
    decided_by: "founder",
    decision: "rejected",
    decision_notes: notes || "",
    decided_at: now(),
  });
}

/**
 * Recupera le richieste HITL in attesa.
 */
export async function getPendingRequests(module?: GCommModule): Promise<HITLRequest[]> {
  const db = getDb();

  let sql = `SELECT * FROM hitl_queue WHERE status = 'pending' AND (expires_at IS NULL OR expires_at > datetime('now'))`;
  const params: any[] = [];

  if (module) {
    sql += ` AND module = ?`;
    params.push(module);
  }

  sql += ` ORDER BY CASE priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'normal' THEN 3 WHEN 'low' THEN 4 END, created_at ASC`;

  const result = await db.query<HITLRequest>(sql, params);
  return result.results || [];
}

/**
 * Scade automaticamente le richieste HITL non gestite.
 */
export async function expireOldRequests(): Promise<number> {
  const db = getDb();

  const result = await db.query(
    `UPDATE hitl_queue SET status = 'expired' WHERE status = 'pending' AND expires_at < datetime('now')`
  );

  const expired = result.meta?.changes || 0;
  if (expired > 0) {
    logger.warn(`${expired} HITL requests expired`);
  }

  return expired;
}

/**
 * Ottieni le statistiche HITL.
 */
export async function getHITLStats(): Promise<{
  pending: number;
  approved_today: number;
  rejected_today: number;
  expired_today: number;
  avg_response_time_hours: number;
}> {
  const db = getDb();

  const pending = await db.query<{ count: number }>(
    `SELECT COUNT(*) as count FROM hitl_queue WHERE status = 'pending'`
  );

  const approvedToday = await db.query<{ count: number }>(
    `SELECT COUNT(*) as count FROM hitl_queue WHERE status = 'approved' AND DATE(decided_at) = DATE('now')`
  );

  const rejectedToday = await db.query<{ count: number }>(
    `SELECT COUNT(*) as count FROM hitl_queue WHERE status = 'rejected' AND DATE(decided_at) = DATE('now')`
  );

  const expiredToday = await db.query<{ count: number }>(
    `SELECT COUNT(*) as count FROM hitl_queue WHERE status = 'expired' AND DATE(expires_at) = DATE('now')`
  );

  // Calcola il tempo medio di risposta (in ore)
  const avgTime = await db.query<{ avg_hours: number }>(
    `SELECT AVG((julianday(decided_at) - julianday(created_at)) * 24) as avg_hours 
     FROM hitl_queue WHERE status IN ('approved', 'rejected') AND decided_at IS NOT NULL`
  );

  return {
    pending: pending.results?.[0]?.count || 0,
    approved_today: approvedToday.results?.[0]?.count || 0,
    rejected_today: rejectedToday.results?.[0]?.count || 0,
    expired_today: expiredToday.results?.[0]?.count || 0,
    avg_response_time_hours: Math.round((avgTime.results?.[0]?.avg_hours || 0) * 10) / 10,
  };
}
