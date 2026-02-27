/**
 * G-CALL Knowledge Specialist — "Il Cervello"
 * ==============================================
 * Agente AI che gestisce la knowledge base vocale e genera script dinamici.
 * 
 * Funzionalità:
 * - Genera script di chiamata basati sulla Knowledge Base condivisa
 * - Prepara risposte alle obiezioni comuni
 * - Analizza i transcript delle chiamate per apprendimento
 * - Aggiorna la Knowledge Base con insight dalle conversazioni
 * - Condivide gli insight con G-PRESS (convergenza)
 */

import { getDb, GCommLogger, now, type KnowledgeDocument } from "@g-comm/shared";

const logger = new GCommLogger("G-CALL:KnowledgeSpecialist");

export interface CallScript {
  opening: string;
  value_proposition: string;
  objection_handlers: ObjectionHandler[];
  closing: string;
  knowledge_context: string;
}

export interface ObjectionHandler {
  objection_pattern: string;
  response: string;
  confidence: number;
}

export interface ConversationInsight {
  topic: string;
  sentiment: string;
  key_points: string[];
  objections_encountered: string[];
  successful_responses: string[];
  recommended_improvements: string[];
}

/**
 * Genera uno script di chiamata personalizzato basato sulla Knowledge Base.
 * Lo script è vincolato al perimetro informativo della Knowledge Base (come G-PRESS).
 */
export async function generateCallScript(params: {
  campaign_objective: string;
  contact_name: string;
  contact_outlet?: string;
  contact_position?: string;
  contact_history?: string;
}): Promise<CallScript> {
  logger.info("Generating call script", { contact: params.contact_name });

  const db = getDb();

  // Recupera i documenti della Knowledge Base utilizzabili da G-CALL
  const docs = await db.query<KnowledgeDocument>(
    `SELECT * FROM knowledge_documents WHERE used_by_call = 1 ORDER BY updated_at DESC LIMIT 10`
  );

  // Costruisci il contesto dalla Knowledge Base
  const knowledgeContext = docs.results
    .map((doc) => `[${doc.title}]: ${doc.content.substring(0, 500)}`)
    .join("\n\n");

  // Recupera le obiezioni più comuni dalle chiamate precedenti
  const commonObjections = await getCommonObjections();

  // Genera lo script
  const script: CallScript = {
    opening: generateOpening(params),
    value_proposition: generateValueProposition(params, knowledgeContext),
    objection_handlers: commonObjections,
    closing: generateClosing(params),
    knowledge_context: knowledgeContext,
  };

  logger.info("Call script generated successfully");
  return script;
}

/**
 * Analizza il transcript di una chiamata completata.
 * Estrae insight e aggiorna la Knowledge Base.
 */
export async function analyzeTranscript(callLogId: number, transcript: string): Promise<ConversationInsight> {
  logger.info(`Analyzing transcript for call ${callLogId}`);

  const db = getDb();

  // Analisi base del transcript
  const insight: ConversationInsight = {
    topic: extractMainTopic(transcript),
    sentiment: analyzeSentiment(transcript),
    key_points: extractKeyPoints(transcript),
    objections_encountered: extractObjections(transcript),
    successful_responses: extractSuccessfulResponses(transcript),
    recommended_improvements: [],
  };

  // Salva le obiezioni trovate per migliorare gli script futuri
  for (const objection of insight.objections_encountered) {
    await db.insert("training_examples", {
      prompt: `Objection: ${objection}`,
      completion: `Context: Call ${callLogId}`,
      category: "call_objection",
      created_at: now(),
    });
  }

  // Log convergenza: condividi insight con G-PRESS
  if (insight.key_points.length > 0) {
    await db.insert("convergence_log", {
      source_module: "g-call",
      source_event_type: "transcript_analyzed",
      source_event_id: callLogId,
      target_module: "g-press",
      action_taken: "insight_shared",
      description: `Key topics from call: ${insight.key_points.join(", ")}`,
      created_at: now(),
    });
  }

  logger.info(`Transcript analysis completed for call ${callLogId}`);
  return insight;
}

/**
 * Recupera le obiezioni più comuni e le migliori risposte.
 */
async function getCommonObjections(): Promise<ObjectionHandler[]> {
  const db = getDb();

  const examples = await db.query<{ prompt: string; completion: string }>(
    `SELECT prompt, completion FROM training_examples WHERE category = 'call_objection' ORDER BY created_at DESC LIMIT 20`
  );

  // Default objection handlers
  const defaultHandlers: ObjectionHandler[] = [
    {
      objection_pattern: "Non ho tempo",
      response: "Capisco perfettamente. Posso richiamarla in un momento più comodo? Le bastano 2 minuti per capire come possiamo aiutarla.",
      confidence: 0.9,
    },
    {
      objection_pattern: "Non mi interessa",
      response: "Comprendo. Prima di chiudere, posso chiederle cosa utilizza attualmente per [obiettivo]? Molti dei nostri clienti avevano la stessa impressione iniziale.",
      confidence: 0.8,
    },
    {
      objection_pattern: "Mandatemi un'email",
      response: "Certamente! Le invio subito un riepilogo personalizzato. Posso chiederle su quale aspetto vorrebbe maggiori dettagli?",
      confidence: 0.95,
    },
    {
      objection_pattern: "Quanto costa?",
      response: "Ottima domanda. Il costo dipende dalle sue esigenze specifiche. Posso farle alcune domande per darle un preventivo preciso?",
      confidence: 0.85,
    },
    {
      objection_pattern: "Devo parlarne con il mio team",
      response: "Assolutamente. Possiamo organizzare una breve call con il suo team? Così posso rispondere direttamente alle loro domande.",
      confidence: 0.85,
    },
  ];

  return defaultHandlers;
}

/**
 * Genera l'apertura della chiamata.
 */
function generateOpening(params: {
  contact_name: string;
  contact_outlet?: string;
  contact_history?: string;
}): string {
  if (params.contact_history) {
    return `Buongiorno ${params.contact_name}, sono [Nome] di Growverse. La richiamo in merito alla nostra precedente conversazione. Ha avuto modo di valutare la nostra proposta?`;
  }
  if (params.contact_outlet) {
    return `Buongiorno ${params.contact_name}, sono [Nome] di Growverse. La contatto perché lavoriamo con professionisti di ${params.contact_outlet} e abbiamo una proposta che potrebbe interessarle.`;
  }
  return `Buongiorno ${params.contact_name}, sono [Nome] di Growverse. La contatto perché abbiamo sviluppato una soluzione innovativa che sta aiutando professionisti come lei a [obiettivo].`;
}

/**
 * Genera la value proposition.
 */
function generateValueProposition(
  params: { campaign_objective: string },
  knowledgeContext: string
): string {
  return `In base al nostro obiettivo di "${params.campaign_objective}", ecco cosa possiamo offrire: [Value proposition basata sulla Knowledge Base]. I nostri clienti hanno ottenuto [risultati concreti].`;
}

/**
 * Genera la chiusura della chiamata.
 */
function generateClosing(params: { contact_name: string }): string {
  return `${params.contact_name}, le propongo di fissare un breve incontro di 15 minuti per approfondire. Quando le farebbe comodo questa settimana?`;
}

// Funzioni di analisi base del transcript
function extractMainTopic(transcript: string): string {
  // Placeholder per analisi AI avanzata
  return "general_discussion";
}

function analyzeSentiment(transcript: string): string {
  const positiveWords = ["ottimo", "interessante", "perfetto", "bene", "grazie", "volentieri"];
  const negativeWords = ["no", "non", "mai", "problema", "costoso", "difficile"];

  const lower = transcript.toLowerCase();
  const posCount = positiveWords.filter((w) => lower.includes(w)).length;
  const negCount = negativeWords.filter((w) => lower.includes(w)).length;

  if (posCount > negCount + 2) return "positive";
  if (negCount > posCount + 2) return "negative";
  return "neutral";
}

function extractKeyPoints(transcript: string): string[] {
  // Placeholder per estrazione AI
  return [];
}

function extractObjections(transcript: string): string[] {
  const objectionPatterns = [
    /non (ho|abbiamo) tempo/gi,
    /non (mi|ci) interessa/gi,
    /mandatemi un'?email/gi,
    /quanto costa/gi,
    /devo parlarne/gi,
    /richiami più tardi/gi,
  ];

  const found: string[] = [];
  for (const pattern of objectionPatterns) {
    const match = transcript.match(pattern);
    if (match) found.push(match[0]);
  }
  return found;
}

function extractSuccessfulResponses(transcript: string): string[] {
  // Placeholder per estrazione AI
  return [];
}
