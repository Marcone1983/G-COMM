/**
 * @g-comm/g-call
 * ===============
 * G-CALL: Ecosistema Vocale Autonomo
 * 
 * Tre agenti AI specializzati:
 * - Il Cacciatore (Lead Researcher): Ricerca e qualifica lead
 * - Il Venditore (Campaign Manager): Gestisce campagne di chiamate
 * - Il Cervello (Knowledge Specialist): Genera script e analizza conversazioni
 * 
 * Ogni azione è validata da G-LAW prima dell'esecuzione.
 * Ogni risultato arricchisce il database unificato dei contatti.
 */

// Lead Researcher — Il Cacciatore
export { researchLeads } from "./lead-researcher";
export type { LeadResearchRequest, QualifiedLead } from "./lead-researcher";

// Campaign Manager — Il Venditore
export {
  createCampaign,
  executeCampaignCycle,
  processCallResult,
  getCampaignStatus,
  getCampaignCallLogs,
} from "./campaign-manager";
export type { CreateCampaignRequest, CallResult } from "./campaign-manager";

// Knowledge Specialist — Il Cervello
export { generateCallScript, analyzeTranscript } from "./knowledge-specialist";
export type { CallScript, ObjectionHandler, ConversationInsight } from "./knowledge-specialist";
