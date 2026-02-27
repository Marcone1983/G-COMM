/**
 * G-COMM Orchestrator — Convergence Engine
 * ==========================================
 * Il cuore dell'apprendimento incrociato.
 * 
 * "Ogni evento diventa conoscenza comune."
 * 
 * Quando G-PRESS invia un'email e il giornalista la apre,
 * G-CALL sa che quel contatto è "caldo" e lo chiama.
 * Quando G-CALL scopre che un contatto è interessato a un topic,
 * G-PRESS genera contenuti mirati per quel topic.
 * 
 * Questo è il vantaggio competitivo di G-COMM:
 * la convergenza tra i canali di comunicazione.
 */

import { getDb, GCommLogger, now, calculateLeadScore, calculateTier, type ConvergenceEvent, type Contact } from "@g-comm/shared";

const logger = new GCommLogger("Orchestrator:Convergence");

export interface ConvergenceRule {
  source_module: string;
  source_event: string;
  target_module: string;
  action: string;
  description: string;
  handler: (event: ConvergenceEvent, contact?: Contact) => Promise<void>;
}

/**
 * Regole di convergenza predefinite.
 * Ogni regola definisce come un evento in un modulo influenza un altro modulo.
 */
const convergenceRules: ConvergenceRule[] = [
  {
    source_module: "g-press",
    source_event: "email_opened",
    target_module: "g-call",
    action: "prioritize_contact",
    description: "Quando un contatto apre un'email G-PRESS, diventa prioritario per G-CALL",
    handler: async (event, contact) => {
      if (!contact) return;
      const db = getDb();
      // Aumenta il lead score del contatto
      const newScore = Math.min(contact.lead_score + 10, 100);
      await db.update("contacts", contact.id, {
        lead_score: newScore,
        tier: calculateTier(newScore),
        unified_score: newScore,
      });
      logger.info(`Contact ${contact.name} prioritized for G-CALL after email open`);
    },
  },
  {
    source_module: "g-press",
    source_event: "email_clicked",
    target_module: "g-call",
    action: "hot_lead_alert",
    description: "Quando un contatto clicca un link in un'email G-PRESS, è un hot lead per G-CALL",
    handler: async (event, contact) => {
      if (!contact) return;
      const db = getDb();
      const newScore = Math.min(contact.lead_score + 25, 100);
      await db.update("contacts", contact.id, {
        lead_score: newScore,
        tier: calculateTier(newScore),
        unified_score: newScore,
        is_vip: newScore >= 80 ? 1 : contact.is_vip ? 1 : 0,
      });
      logger.info(`HOT LEAD: ${contact.name} clicked email link — prioritized for immediate call`);
    },
  },
  {
    source_module: "g-call",
    source_event: "call_positive_sentiment",
    target_module: "g-press",
    action: "personalize_content",
    description: "Quando G-CALL rileva sentiment positivo, G-PRESS personalizza i contenuti",
    handler: async (event, contact) => {
      if (!contact) return;
      const db = getDb();
      const newScore = Math.min(contact.lead_score + 15, 100);
      await db.update("contacts", contact.id, {
        lead_score: newScore,
        tier: calculateTier(newScore),
        unified_score: newScore,
      });
      logger.info(`Contact ${contact.name} marked for personalized G-PRESS content after positive call`);
    },
  },
  {
    source_module: "g-call",
    source_event: "appointment_booked",
    target_module: "g-press",
    action: "send_confirmation_content",
    description: "Quando G-CALL fissa un appuntamento, G-PRESS invia contenuti di conferma",
    handler: async (event, contact) => {
      if (!contact) return;
      const db = getDb();
      const newScore = Math.min(contact.lead_score + 30, 100);
      await db.update("contacts", contact.id, {
        lead_score: newScore,
        tier: "S",
        unified_score: newScore,
        is_vip: 1,
      });
      logger.info(`APPOINTMENT BOOKED: ${contact.name} — tier upgraded to S, VIP enabled`);
    },
  },
  {
    source_module: "g-call",
    source_event: "do_not_call",
    target_module: "g-press",
    action: "reduce_frequency",
    description: "Quando un contatto chiede di non essere chiamato, G-PRESS riduce la frequenza",
    handler: async (event, contact) => {
      if (!contact) return;
      const db = getDb();
      const newScore = Math.max(contact.lead_score - 20, 0);
      await db.update("contacts", contact.id, {
        lead_score: newScore,
        tier: calculateTier(newScore),
        unified_score: newScore,
      });
      logger.info(`Contact ${contact.name} requested do-not-call — lead score reduced, G-PRESS frequency lowered`);
    },
  },
];

/**
 * Processa un evento di convergenza.
 * Cerca le regole applicabili e le esegue.
 */
export async function processConvergenceEvent(event: {
  source_module: string;
  source_event_type: string;
  source_event_id?: number;
  contact_id?: number;
}): Promise<{ rules_applied: number }> {
  logger.info(`Processing convergence event: ${event.source_module}/${event.source_event_type}`);

  const db = getDb();
  let rulesApplied = 0;

  // Recupera il contatto se disponibile
  let contact: Contact | null = null;
  if (event.contact_id) {
    contact = await db.findById<Contact>("contacts", event.contact_id);
  }

  // Cerca le regole applicabili
  const applicableRules = convergenceRules.filter(
    (rule) => rule.source_module === event.source_module && rule.source_event === event.source_event_type
  );

  for (const rule of applicableRules) {
    try {
      // Crea l'evento di convergenza
      const convergenceEvent: ConvergenceEvent = {
        id: 0,
        source_module: event.source_module as any,
        source_event_type: event.source_event_type,
        source_event_id: event.source_event_id,
        target_module: rule.target_module as any,
        action_taken: rule.action,
        contact_id: event.contact_id,
        score_change: 0,
        description: rule.description,
        created_at: now(),
      };

      // Esegui l'handler della regola
      await rule.handler(convergenceEvent, contact || undefined);

      // Registra l'evento nel log di convergenza
      await db.insert("convergence_log", {
        source_module: event.source_module,
        source_event_type: event.source_event_type,
        source_event_id: event.source_event_id || null,
        target_module: rule.target_module,
        action_taken: rule.action,
        contact_id: event.contact_id || null,
        description: rule.description,
        created_at: now(),
      });

      rulesApplied++;
    } catch (error) {
      logger.error(`Convergence rule failed: ${rule.action}`, error);
    }
  }

  logger.info(`Convergence event processed: ${rulesApplied} rules applied`);
  return { rules_applied: rulesApplied };
}

/**
 * Ottieni le statistiche di convergenza.
 */
export async function getConvergenceStats(days: number = 30): Promise<{
  total_events: number;
  by_source: Record<string, number>;
  by_target: Record<string, number>;
  top_actions: { action: string; count: number }[];
}> {
  const db = getDb();
  const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const total = await db.query<{ count: number }>(
    `SELECT COUNT(*) as count FROM convergence_log WHERE created_at >= ?`,
    [fromDate]
  );

  const bySource = await db.query<{ source_module: string; count: number }>(
    `SELECT source_module, COUNT(*) as count FROM convergence_log WHERE created_at >= ? GROUP BY source_module`,
    [fromDate]
  );

  const byTarget = await db.query<{ target_module: string; count: number }>(
    `SELECT target_module, COUNT(*) as count FROM convergence_log WHERE created_at >= ? GROUP BY target_module`,
    [fromDate]
  );

  const topActions = await db.query<{ action_taken: string; count: number }>(
    `SELECT action_taken, COUNT(*) as count FROM convergence_log WHERE created_at >= ? GROUP BY action_taken ORDER BY count DESC LIMIT 10`,
    [fromDate]
  );

  return {
    total_events: total.results?.[0]?.count || 0,
    by_source: Object.fromEntries(bySource.results.map((r) => [r.source_module, r.count])),
    by_target: Object.fromEntries(byTarget.results.map((r) => [r.target_module, r.count])),
    top_actions: topActions.results.map((r) => ({ action: r.action_taken, count: r.count })),
  };
}
