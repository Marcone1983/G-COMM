/**
 * G-LAW Pre-Execution Validator
 * ===============================
 * Valida OGNI azione del sistema PRIMA dell'esecuzione.
 * "G-LAW non è un modulo aggiunto, è un gate sistemico."
 * 
 * Nessuna email viene inviata, nessuna chiamata viene effettuata,
 * nessun contenuto viene pubblicato senza l'approvazione di G-LAW.
 */

import { getDb, GCommLogger, now, isWithinSendingWindow, type GLawValidationRequest, type GLawValidationResult, type GLawPolicy } from "@g-comm/shared";

const logger = new GCommLogger("G-LAW:PreExecution");

/**
 * Valida un'azione prima della sua esecuzione.
 * Questa è la funzione principale chiamata da TUTTI i moduli.
 */
export async function validateAction(request: GLawValidationRequest): Promise<GLawValidationResult> {
  logger.info(`Validating action: ${request.module}/${request.action_type}`);

  const db = getDb();
  const rulesChecked: string[] = [];
  let approved = true;
  let blockReason = "";

  // 1. Recupera le policy attive per questo modulo
  const policies = await db.query<GLawPolicy>(
    `SELECT * FROM glaw_policies WHERE is_active = 1 AND (module = ? OR module = 'all') ORDER BY priority ASC`,
    [request.module]
  );

  for (const policy of policies.results) {
    rulesChecked.push(policy.name);
    const config = JSON.parse(policy.rule_config);

    switch (policy.rule_type) {
      case "blacklist":
        if (config.enabled) {
          const isBlocked = await checkBlacklist(request);
          if (isBlocked) {
            approved = false;
            blockReason = `Contatto in blacklist`;
          }
        }
        break;

      case "rate_limit":
        if (request.target_contact_id) {
          const exceeded = await checkRateLimit(request, config);
          if (exceeded) {
            approved = false;
            blockReason = `Rate limit superato: max ${config.max} ${config.action} per ${config.period}`;
          }
        }
        break;

      case "time_window":
        if (!isWithinSendingWindow(config.start, config.end, config.timezone)) {
          approved = false;
          blockReason = `Fuori dalla finestra oraria consentita (${config.start}-${config.end} ${config.timezone})`;
        }
        break;

      case "content_policy":
        // Placeholder per analisi del contenuto con AI
        break;

      case "custom":
        // Placeholder per regole personalizzate
        break;
    }

    if (!approved) break; // Stop alla prima violazione
  }

  // 2. Registra la decisione nell'audit trail
  const auditId = await db.insert("glaw_audit_trail", {
    module: request.module,
    action_type: request.action_type,
    action_description: request.action_description,
    target_contact_id: request.target_contact_id || null,
    target_email: request.target_email || null,
    target_phone: request.target_phone || null,
    decision: approved ? "approved" : "blocked",
    reason: approved ? "All checks passed" : blockReason,
    rule_applied: rulesChecked.join(", "),
    request_data: request.request_data ? JSON.stringify(request.request_data) : null,
    decided_at: now(),
  });

  const result: GLawValidationResult = {
    approved,
    reason: approved ? "All checks passed" : blockReason,
    rules_checked: rulesChecked,
    audit_id: auditId || 0,
  };

  if (!approved) {
    logger.warn(`Action BLOCKED: ${request.module}/${request.action_type} — ${blockReason}`);
  } else {
    logger.info(`Action APPROVED: ${request.module}/${request.action_type}`);
  }

  return result;
}

/**
 * Controlla se il contatto è in blacklist.
 */
async function checkBlacklist(request: GLawValidationRequest): Promise<boolean> {
  const db = getDb();

  let sql = `SELECT COUNT(*) as count FROM glaw_blacklist WHERE (is_permanent = 1 OR expires_at > datetime('now'))`;
  const params: any[] = [];

  if (request.target_contact_id) {
    sql += ` AND contact_id = ?`;
    params.push(request.target_contact_id);
  } else if (request.target_email) {
    sql += ` AND email = ?`;
    params.push(request.target_email);
  } else if (request.target_phone) {
    sql += ` AND phone = ?`;
    params.push(request.target_phone);
  } else {
    return false;
  }

  const result = await db.query<{ count: number }>(sql, params);
  return (result.results?.[0]?.count || 0) > 0;
}

/**
 * Controlla i rate limit per contatto.
 */
async function checkRateLimit(
  request: GLawValidationRequest,
  config: { max: number; period: string; action: string }
): Promise<boolean> {
  const db = getDb();

  let dateFilter = "";
  switch (config.period) {
    case "day":
      dateFilter = `DATE(decided_at) = DATE('now')`;
      break;
    case "week":
      dateFilter = `decided_at >= datetime('now', '-7 days')`;
      break;
    case "month":
      dateFilter = `decided_at >= datetime('now', '-30 days')`;
      break;
    default:
      dateFilter = `DATE(decided_at) = DATE('now')`;
  }

  const result = await db.query<{ count: number }>(
    `SELECT COUNT(*) as count FROM glaw_audit_trail 
     WHERE target_contact_id = ? AND module = ? AND decision = 'approved' AND ${dateFilter}`,
    [request.target_contact_id, request.module]
  );

  return (result.results?.[0]?.count || 0) >= config.max;
}

/**
 * Aggiunge un contatto alla blacklist.
 */
export async function addToBlacklist(params: {
  contact_id?: number;
  email?: string;
  phone?: string;
  reason: string;
  blocked_by?: string;
  is_permanent?: boolean;
  expires_days?: number;
}): Promise<number | null> {
  const db = getDb();

  const expiresAt = params.expires_days
    ? new Date(Date.now() + params.expires_days * 24 * 60 * 60 * 1000).toISOString()
    : null;

  return db.insert("glaw_blacklist", {
    contact_id: params.contact_id || null,
    email: params.email || null,
    phone: params.phone || null,
    reason: params.reason,
    blocked_by: params.blocked_by || "system",
    is_permanent: params.is_permanent ? 1 : 0,
    expires_at: expiresAt,
    created_at: now(),
  });
}

/**
 * Rimuove un contatto dalla blacklist.
 */
export async function removeFromBlacklist(blacklistId: number): Promise<boolean> {
  const db = getDb();
  return db.delete("glaw_blacklist", blacklistId);
}
