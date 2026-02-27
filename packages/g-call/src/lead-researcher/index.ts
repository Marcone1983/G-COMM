/**
 * G-CALL Lead Researcher — "Il Cacciatore"
 * ==========================================
 * Agente AI che ricerca e qualifica lead prima delle chiamate.
 * 
 * Funzionalità:
 * - Ricerca lead da fonti multiple (LinkedIn, database contatti, web)
 * - Qualifica i lead basandosi su criteri predefiniti
 * - Arricchisce i profili con informazioni pubbliche
 * - Prepara il briefing per il Campaign Manager
 * - Si integra con il database unificato dei contatti
 */

import { getDb, GCommLogger, type Contact } from "@g-comm/shared";

const logger = new GCommLogger("G-CALL:LeadResearcher");

export interface LeadResearchRequest {
  campaign_id: number;
  target_criteria: {
    categories?: string[];
    countries?: string[];
    min_lead_score?: number;
    has_phone?: boolean;
    exclude_recently_contacted_days?: number;
  };
  max_results?: number;
}

export interface QualifiedLead {
  contact: Contact;
  qualification_score: number;
  research_notes: string;
  recommended_approach: string;
  best_call_time?: string;
}

/**
 * Ricerca e qualifica lead dal database unificato dei contatti.
 * Utilizza i dati cross-module (G-PRESS + G-CALL) per la qualificazione.
 */
export async function researchLeads(request: LeadResearchRequest): Promise<QualifiedLead[]> {
  logger.info("Starting lead research", { campaign_id: request.campaign_id });

  const db = getDb();
  const maxResults = request.max_results || 50;

  // Costruisci la query basata sui criteri
  let sql = `SELECT * FROM contacts WHERE is_active = 1 AND is_blacklisted = 0`;
  const params: any[] = [];

  if (request.target_criteria.has_phone) {
    sql += ` AND phone IS NOT NULL AND phone != ''`;
  }

  if (request.target_criteria.categories && request.target_criteria.categories.length > 0) {
    const placeholders = request.target_criteria.categories.map(() => "?").join(", ");
    sql += ` AND category IN (${placeholders})`;
    params.push(...request.target_criteria.categories);
  }

  if (request.target_criteria.countries && request.target_criteria.countries.length > 0) {
    const placeholders = request.target_criteria.countries.map(() => "?").join(", ");
    sql += ` AND country IN (${placeholders})`;
    params.push(...request.target_criteria.countries);
  }

  if (request.target_criteria.min_lead_score) {
    sql += ` AND lead_score >= ?`;
    params.push(request.target_criteria.min_lead_score);
  }

  if (request.target_criteria.exclude_recently_contacted_days) {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - request.target_criteria.exclude_recently_contacted_days);
    sql += ` AND (call_last_contacted IS NULL OR call_last_contacted < ?)`;
    params.push(daysAgo.toISOString());
  }

  // Ordina per lead_score decrescente (i migliori lead prima)
  sql += ` ORDER BY lead_score DESC, unified_score DESC LIMIT ?`;
  params.push(maxResults);

  const result = await db.query<Contact>(sql, params);

  if (!result.success) {
    logger.error("Failed to research leads", result.error);
    return [];
  }

  // Qualifica ogni lead
  const qualifiedLeads: QualifiedLead[] = result.results.map((contact) => {
    const qualScore = calculateQualificationScore(contact);
    return {
      contact,
      qualification_score: qualScore,
      research_notes: generateResearchNotes(contact),
      recommended_approach: determineApproach(contact),
      best_call_time: determineBestCallTime(contact),
    };
  });

  // Ordina per qualification score
  qualifiedLeads.sort((a, b) => b.qualification_score - a.qualification_score);

  logger.info(`Lead research completed: ${qualifiedLeads.length} qualified leads found`);
  return qualifiedLeads;
}

/**
 * Calcola il punteggio di qualificazione per un lead.
 * Utilizza dati cross-module per una valutazione completa.
 */
function calculateQualificationScore(contact: Contact): number {
  let score = 0;

  // Ha interagito con G-PRESS? (segnale positivo)
  if (contact.press_emails_opened > 0) score += 20;
  if (contact.press_emails_clicked > 0) score += 30;
  if (contact.press_response_rate > 0.5) score += 15;

  // Ha un telefono verificato?
  if (contact.phone) score += 10;
  if (contact.verified) score += 10;

  // È VIP?
  if (contact.is_vip) score += 15;

  // Lead score esistente
  score += Math.min(contact.lead_score * 0.5, 25);

  return Math.min(Math.round(score), 100);
}

/**
 * Genera note di ricerca per il briefing pre-chiamata.
 */
function generateResearchNotes(contact: Contact): string {
  const notes: string[] = [];

  if (contact.outlet) notes.push(`Lavora presso: ${contact.outlet}`);
  if (contact.position) notes.push(`Ruolo: ${contact.position}`);
  if (contact.press_emails_opened > 0) {
    notes.push(`Ha aperto ${contact.press_emails_opened} email da G-PRESS`);
  }
  if (contact.press_emails_clicked > 0) {
    notes.push(`Ha cliccato ${contact.press_emails_clicked} link nelle email`);
  }
  if (contact.call_attempts > 0) {
    notes.push(`Precedenti tentativi di chiamata: ${contact.call_attempts}`);
  }
  if (contact.notes) notes.push(`Note: ${contact.notes}`);

  return notes.join(". ") || "Nessuna informazione aggiuntiva disponibile.";
}

/**
 * Determina l'approccio consigliato per la chiamata.
 */
function determineApproach(contact: Contact): string {
  // Se ha interagito con G-PRESS, usa quello come gancio
  if (contact.press_emails_clicked > 0) {
    return "WARM_LEAD: Ha interagito con i nostri contenuti. Fare riferimento all'articolo cliccato.";
  }
  if (contact.press_emails_opened > 0) {
    return "LUKEWARM_LEAD: Ha aperto le nostre email. Menzionare il contenuto inviato.";
  }
  if (contact.call_sentiment_avg > 0.5) {
    return "POSITIVE_HISTORY: Precedente interazione positiva. Riprendere il discorso.";
  }
  return "COLD_LEAD: Primo contatto. Usare lo script standard con value proposition.";
}

/**
 * Determina il miglior orario per chiamare il contatto.
 */
function determineBestCallTime(contact: Contact): string {
  // Default: mattina per l'Italia
  if (contact.country === "IT") return "09:30-11:30";
  if (contact.country === "US") return "14:00-16:00"; // Mattina EST
  if (contact.country === "UK") return "10:00-12:00";
  return "10:00-12:00";
}
