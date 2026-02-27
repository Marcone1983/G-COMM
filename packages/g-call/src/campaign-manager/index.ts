/**
 * G-CALL Campaign Manager — "Il Venditore"
 * ==========================================
 * Agente AI che gestisce le campagne di chiamate outbound.
 * 
 * Funzionalità:
 * - Crea e gestisce campagne di chiamate
 * - Esegue chiamate tramite provider vocale (Vapi/Twilio)
 * - Analizza le conversazioni in tempo reale
 * - Gestisce le obiezioni con risposte dinamiche
 * - Registra ogni interazione nel database unificato
 * - Rispetta le policy G-LAW prima di ogni chiamata
 */

import { getDb, GCommLogger, now, isWithinSendingWindow, type CallCampaign, type CallLog, type Contact } from "@g-comm/shared";

const logger = new GCommLogger("G-CALL:CampaignManager");

export interface CreateCampaignRequest {
  name: string;
  description?: string;
  script_template?: string;
  objective?: string;
  max_calls_per_day?: number;
  window_start?: string;
  window_end?: string;
  timezone?: string;
  contact_ids: number[];
}

export interface CallResult {
  success: boolean;
  call_log_id?: number;
  outcome?: string;
  duration_seconds?: number;
  summary?: string;
  next_action?: string;
  error?: string;
}

/**
 * Crea una nuova campagna di chiamate.
 */
export async function createCampaign(request: CreateCampaignRequest): Promise<number | null> {
  logger.info("Creating new call campaign", { name: request.name });

  const db = getDb();

  const campaignId = await db.insert("call_campaigns", {
    name: request.name,
    description: request.description || "",
    script_template: request.script_template || "",
    objective: request.objective || "",
    max_calls_per_day: request.max_calls_per_day || 50,
    window_start: request.window_start || "09:00",
    window_end: request.window_end || "18:00",
    timezone: request.timezone || "Europe/Rome",
    total_contacts: request.contact_ids.length,
    status: "draft",
    created_at: now(),
    updated_at: now(),
  });

  if (campaignId) {
    logger.info(`Campaign created: ${campaignId}`, { total_contacts: request.contact_ids.length });
  }

  return campaignId;
}

/**
 * Esegue il ciclo di chiamate per una campagna.
 * Rispetta i limiti di G-LAW e le finestre orarie.
 */
export async function executeCampaignCycle(campaignId: number): Promise<{
  calls_made: number;
  calls_connected: number;
  appointments_booked: number;
}> {
  logger.info(`Executing campaign cycle for campaign ${campaignId}`);

  const db = getDb();
  const campaign = await db.findById<CallCampaign>("call_campaigns", campaignId);

  if (!campaign) {
    logger.error(`Campaign ${campaignId} not found`);
    return { calls_made: 0, calls_connected: 0, appointments_booked: 0 };
  }

  if (campaign.status !== "active") {
    logger.warn(`Campaign ${campaignId} is not active (status: ${campaign.status})`);
    return { calls_made: 0, calls_connected: 0, appointments_booked: 0 };
  }

  // Verifica finestra oraria (G-LAW compliance)
  if (!isWithinSendingWindow(campaign.window_start, campaign.window_end, campaign.timezone)) {
    logger.info("Outside calling window. Skipping cycle.");
    return { calls_made: 0, calls_connected: 0, appointments_booked: 0 };
  }

  // Calcola quante chiamate possiamo fare in questo ciclo
  const todayCalls = await db.query<{ count: number }>(
    `SELECT COUNT(*) as count FROM call_logs WHERE campaign_id = ? AND DATE(created_at) = DATE('now')`,
    [campaignId]
  );
  const callsMadeToday = todayCalls.results?.[0]?.count || 0;
  const remainingCalls = Math.max(0, campaign.max_calls_per_day - callsMadeToday);

  if (remainingCalls === 0) {
    logger.info("Daily call limit reached. Skipping cycle.");
    return { calls_made: 0, calls_connected: 0, appointments_booked: 0 };
  }

  // Ottieni i contatti da chiamare (non ancora chiamati in questa campagna)
  const contacts = await db.query<Contact>(
    `SELECT c.* FROM contacts c 
     WHERE c.is_active = 1 AND c.is_blacklisted = 0 
     AND c.phone IS NOT NULL AND c.phone != ''
     AND c.id NOT IN (SELECT contact_id FROM call_logs WHERE campaign_id = ? AND contact_id IS NOT NULL)
     ORDER BY c.lead_score DESC
     LIMIT ?`,
    [campaignId, remainingCalls]
  );

  let callsMade = 0;
  let callsConnected = 0;
  let appointmentsBooked = 0;

  for (const contact of contacts.results) {
    // Verifica G-LAW prima di ogni chiamata
    const glawApproved = await checkGLawCompliance(contact, campaignId);

    if (!glawApproved) {
      logger.warn(`G-LAW blocked call to ${contact.name}`);
      continue;
    }

    // Registra il tentativo di chiamata
    const callLogId = await db.insert("call_logs", {
      campaign_id: campaignId,
      contact_id: contact.id,
      phone_number: contact.phone,
      direction: "outbound",
      status: "initiated",
      glaw_approved: 1,
      created_at: now(),
    });

    callsMade++;

    // TODO: Integrazione con provider vocale (Vapi/Twilio)
    // Per ora, registriamo il tentativo e il risultato sarà aggiornato
    // quando il provider vocale invierà il webhook di completamento.

    logger.info(`Call initiated to ${contact.name} (${contact.phone})`, { call_log_id: callLogId });
  }

  // Aggiorna le metriche della campagna
  await db.update("call_campaigns", campaignId, {
    calls_made: campaign.calls_made + callsMade,
    calls_connected: campaign.calls_connected + callsConnected,
    appointments_booked: campaign.appointments_booked + appointmentsBooked,
    last_batch_at: now(),
  });

  logger.info(`Campaign cycle completed`, { callsMade, callsConnected, appointmentsBooked });

  return { calls_made: callsMade, calls_connected: callsConnected, appointments_booked: appointmentsBooked };
}

/**
 * Processa il risultato di una chiamata (callback dal provider vocale).
 */
export async function processCallResult(callLogId: number, result: {
  status: string;
  duration_seconds: number;
  transcript?: string;
  summary?: string;
  sentiment?: string;
  sentiment_score?: number;
  outcome?: string;
  next_action?: string;
  appointment_date?: string;
}): Promise<void> {
  logger.info(`Processing call result for call ${callLogId}`);

  const db = getDb();

  // Aggiorna il call log
  await db.update("call_logs", callLogId, {
    status: result.status,
    duration_seconds: result.duration_seconds,
    transcript: result.transcript,
    summary: result.summary,
    sentiment: result.sentiment || "neutral",
    sentiment_score: result.sentiment_score || 0,
    outcome: result.outcome || "no_answer",
    next_action: result.next_action,
    appointment_date: result.appointment_date,
    ended_at: now(),
  });

  // Aggiorna il contatto nel database unificato (CONVERGENZA!)
  const callLog = await db.findById<CallLog>("call_logs", callLogId);
  if (callLog && callLog.contact_id) {
    const contact = await db.findById<Contact>("contacts", callLog.contact_id);
    if (contact) {
      const updates: Record<string, any> = {
        call_attempts: contact.call_attempts + 1,
        call_last_contacted: now(),
      };

      if (result.status === "completed" || result.status === "connected") {
        updates.call_connected = contact.call_connected + 1;
        updates.call_avg_duration_sec = Math.round(
          ((contact.call_avg_duration_sec * contact.call_connected) + result.duration_seconds) /
          (contact.call_connected + 1)
        );
      }

      if (result.sentiment_score !== undefined) {
        updates.call_sentiment_avg = contact.call_connected > 0
          ? ((contact.call_sentiment_avg * contact.call_connected) + result.sentiment_score) / (contact.call_connected + 1)
          : result.sentiment_score;
      }

      if (result.outcome === "appointment") {
        updates.call_appointments_booked = contact.call_appointments_booked + 1;
      }

      await db.update("contacts", callLog.contact_id, updates);

      // Log convergenza nell'Orchestrator
      await db.insert("convergence_log", {
        source_module: "g-call",
        source_event_type: "call_completed",
        source_event_id: callLogId,
        target_module: "orchestrator",
        action_taken: "contact_score_updated",
        contact_id: callLog.contact_id,
        score_change: result.sentiment_score || 0,
        description: `Call to ${contact.name}: ${result.outcome} (sentiment: ${result.sentiment})`,
        created_at: now(),
      });
    }
  }

  logger.info(`Call result processed for call ${callLogId}: ${result.outcome}`);
}

/**
 * Verifica la compliance G-LAW prima di una chiamata.
 */
async function checkGLawCompliance(contact: Contact, campaignId: number): Promise<boolean> {
  const db = getDb();

  // 1. Controlla blacklist
  if (contact.is_blacklisted) {
    await logGLawDecision(contact, "blocked", "Contact is blacklisted", "blacklist_check");
    return false;
  }

  // 2. Controlla rate limit giornaliero per contatto
  const todayCalls = await db.query<{ count: number }>(
    `SELECT COUNT(*) as count FROM call_logs WHERE contact_id = ? AND DATE(created_at) = DATE('now')`,
    [contact.id]
  );
  if ((todayCalls.results?.[0]?.count || 0) >= 2) {
    await logGLawDecision(contact, "blocked", "Daily call limit reached for contact", "max_calls_per_contact_per_day");
    return false;
  }

  // 3. Controlla se il contatto ha chiesto di non essere chiamato
  const callLogs = await db.query<CallLog>(
    `SELECT * FROM call_logs WHERE contact_id = ? AND outcome = 'do_not_call' LIMIT 1`,
    [contact.id]
  );
  if (callLogs.results.length > 0) {
    await logGLawDecision(contact, "blocked", "Contact requested do-not-call", "do_not_call_check");
    return false;
  }

  // Approvato
  await logGLawDecision(contact, "approved", "All checks passed", "full_compliance_check");
  return true;
}

/**
 * Registra una decisione G-LAW nell'audit trail.
 */
async function logGLawDecision(
  contact: Contact,
  decision: string,
  reason: string,
  ruleApplied: string
): Promise<void> {
  const db = getDb();
  await db.insert("glaw_audit_trail", {
    module: "g-call",
    action_type: "outbound_call",
    action_description: `Call to ${contact.name}`,
    target_contact_id: contact.id,
    target_phone: contact.phone,
    decision,
    reason,
    rule_applied: ruleApplied,
    decided_at: now(),
  });
}

/**
 * Ottieni lo stato di una campagna.
 */
export async function getCampaignStatus(campaignId: number): Promise<CallCampaign | null> {
  const db = getDb();
  return db.findById<CallCampaign>("call_campaigns", campaignId);
}

/**
 * Ottieni i log delle chiamate di una campagna.
 */
export async function getCampaignCallLogs(campaignId: number): Promise<CallLog[]> {
  const db = getDb();
  return db.findAll<CallLog>("call_logs", { campaign_id: campaignId }, { orderBy: "created_at DESC" });
}
