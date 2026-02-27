/**
 * G-LAW Audit Trail
 * ==================
 * Registro immutabile di OGNI azione del sistema.
 * Ogni email inviata, ogni chiamata effettuata, ogni contenuto generato
 * viene registrato qui con la decisione di G-LAW.
 * 
 * Questo è il "libro mastro" del sistema G-COMM.
 */

import { getDb, GCommLogger, type GLawAuditEntry, type GCommModule } from "@g-comm/shared";

const logger = new GCommLogger("G-LAW:AuditTrail");

export interface AuditQueryParams {
  module?: GCommModule;
  decision?: "approved" | "blocked" | "flagged";
  contact_id?: number;
  from_date?: string;
  to_date?: string;
  limit?: number;
  offset?: number;
}

export interface AuditSummary {
  total_actions: number;
  approved: number;
  blocked: number;
  flagged: number;
  by_module: Record<string, { approved: number; blocked: number }>;
  top_blocked_reasons: { reason: string; count: number }[];
}

/**
 * Recupera le entry dell'audit trail con filtri.
 */
export async function queryAuditTrail(params: AuditQueryParams): Promise<GLawAuditEntry[]> {
  const db = getDb();

  let sql = `SELECT * FROM glaw_audit_trail WHERE 1=1`;
  const queryParams: any[] = [];

  if (params.module) {
    sql += ` AND module = ?`;
    queryParams.push(params.module);
  }

  if (params.decision) {
    sql += ` AND decision = ?`;
    queryParams.push(params.decision);
  }

  if (params.contact_id) {
    sql += ` AND target_contact_id = ?`;
    queryParams.push(params.contact_id);
  }

  if (params.from_date) {
    sql += ` AND decided_at >= ?`;
    queryParams.push(params.from_date);
  }

  if (params.to_date) {
    sql += ` AND decided_at <= ?`;
    queryParams.push(params.to_date);
  }

  sql += ` ORDER BY decided_at DESC`;

  if (params.limit) {
    sql += ` LIMIT ?`;
    queryParams.push(params.limit);
  }

  if (params.offset) {
    sql += ` OFFSET ?`;
    queryParams.push(params.offset);
  }

  const result = await db.query<GLawAuditEntry>(sql, queryParams);
  return result.results || [];
}

/**
 * Genera un riepilogo dell'audit trail.
 */
export async function getAuditSummary(days: number = 30): Promise<AuditSummary> {
  const db = getDb();

  const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  // Conteggi totali
  const totals = await db.query<{ decision: string; count: number }>(
    `SELECT decision, COUNT(*) as count FROM glaw_audit_trail WHERE decided_at >= ? GROUP BY decision`,
    [fromDate]
  );

  // Conteggi per modulo
  const byModule = await db.query<{ module: string; decision: string; count: number }>(
    `SELECT module, decision, COUNT(*) as count FROM glaw_audit_trail WHERE decided_at >= ? GROUP BY module, decision`,
    [fromDate]
  );

  // Top motivi di blocco
  const topBlocked = await db.query<{ reason: string; count: number }>(
    `SELECT reason, COUNT(*) as count FROM glaw_audit_trail WHERE decided_at >= ? AND decision = 'blocked' GROUP BY reason ORDER BY count DESC LIMIT 10`,
    [fromDate]
  );

  // Costruisci il riepilogo
  const summary: AuditSummary = {
    total_actions: 0,
    approved: 0,
    blocked: 0,
    flagged: 0,
    by_module: {},
    top_blocked_reasons: topBlocked.results || [],
  };

  for (const row of totals.results) {
    summary.total_actions += row.count;
    if (row.decision === "approved") summary.approved = row.count;
    if (row.decision === "blocked") summary.blocked = row.count;
    if (row.decision === "flagged") summary.flagged = row.count;
  }

  for (const row of byModule.results) {
    if (!summary.by_module[row.module]) {
      summary.by_module[row.module] = { approved: 0, blocked: 0 };
    }
    if (row.decision === "approved") summary.by_module[row.module].approved = row.count;
    if (row.decision === "blocked") summary.by_module[row.module].blocked = row.count;
  }

  return summary;
}

/**
 * Esporta l'audit trail in formato CSV per compliance esterna.
 */
export async function exportAuditTrailCSV(days: number = 90): Promise<string> {
  const entries = await queryAuditTrail({
    from_date: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
    limit: 10000,
  });

  const header = "ID,Module,Action Type,Description,Contact ID,Email,Phone,Decision,Reason,Rule Applied,Timestamp\n";
  const rows = entries.map((e) =>
    `${e.id},"${e.module}","${e.action_type}","${e.action_description || ""}",${e.target_contact_id || ""},"${e.target_email || ""}","${e.target_phone || ""}","${e.decision}","${e.reason || ""}","${e.rule_applied || ""}","${e.decided_at}"`
  ).join("\n");

  return header + rows;
}
