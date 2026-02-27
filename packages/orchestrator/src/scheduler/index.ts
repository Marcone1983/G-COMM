/**
 * G-COMM Orchestrator — Scheduler
 * =================================
 * Gestisce i task schedulati e ricorrenti del sistema.
 * Coordina l'esecuzione dei cicli di G-PRESS e G-CALL.
 * 
 * Task principali:
 * - Ciclo Autopilota G-PRESS (ogni ora)
 * - Ciclo Campagne G-CALL (ogni 30 min durante finestra oraria)
 * - Ricalcolo Lead Score (ogni 6 ore)
 * - Pulizia e manutenzione (ogni giorno)
 * - Follow-up automatici (ogni 4 ore)
 */

import { getDb, GCommLogger, now, type OrchestratorTask } from "@g-comm/shared";

const logger = new GCommLogger("Orchestrator:Scheduler");

/**
 * Registra un nuovo task schedulato.
 */
export async function registerTask(params: {
  name: string;
  description?: string;
  task_type: "cron" | "interval" | "one_time" | "event_driven";
  cron_expression?: string;
  interval_seconds?: number;
  target_module: string;
  target_action: string;
  target_params?: Record<string, any>;
}): Promise<number | null> {
  logger.info(`Registering task: ${params.name}`);

  const db = getDb();

  return db.insert("orchestrator_tasks", {
    name: params.name,
    description: params.description || "",
    task_type: params.task_type,
    cron_expression: params.cron_expression || null,
    interval_seconds: params.interval_seconds || null,
    target_module: params.target_module,
    target_action: params.target_action,
    target_params: params.target_params ? JSON.stringify(params.target_params) : null,
    status: "active",
    run_count: 0,
    error_count: 0,
    created_at: now(),
    updated_at: now(),
  });
}

/**
 * Esegue il ciclo principale dello scheduler.
 * Controlla quali task devono essere eseguiti e li avvia.
 */
export async function runSchedulerCycle(): Promise<{
  tasks_checked: number;
  tasks_executed: number;
  tasks_failed: number;
}> {
  logger.info("Running scheduler cycle");

  const db = getDb();
  let tasksChecked = 0;
  let tasksExecuted = 0;
  let tasksFailed = 0;

  // Recupera tutti i task attivi
  const tasks = await db.findAll<OrchestratorTask>(
    "orchestrator_tasks",
    { status: "active" },
    { orderBy: "created_at ASC" }
  );

  for (const task of tasks) {
    tasksChecked++;

    // Verifica se il task deve essere eseguito
    if (!shouldExecute(task)) continue;

    try {
      logger.info(`Executing task: ${task.name} (${task.target_module}/${task.target_action})`);

      // Esegui il task in base al modulo target
      const result = await executeTask(task);

      // Aggiorna lo stato del task
      await db.update("orchestrator_tasks", task.id, {
        last_run_at: now(),
        last_result: JSON.stringify(result),
        run_count: task.run_count + 1,
        next_run_at: calculateNextRun(task),
      });

      tasksExecuted++;
      logger.info(`Task completed: ${task.name}`, result);
    } catch (error) {
      tasksFailed++;
      logger.error(`Task failed: ${task.name}`, error);

      await db.update("orchestrator_tasks", task.id, {
        last_run_at: now(),
        last_result: JSON.stringify({ error: String(error) }),
        error_count: task.error_count + 1,
      });
    }
  }

  logger.info(`Scheduler cycle completed`, { tasksChecked, tasksExecuted, tasksFailed });
  return { tasks_checked: tasksChecked, tasks_executed: tasksExecuted, tasks_failed: tasksFailed };
}

/**
 * Verifica se un task deve essere eseguito ora.
 */
function shouldExecute(task: OrchestratorTask): boolean {
  if (!task.last_run_at) return true; // Mai eseguito

  const lastRun = new Date(task.last_run_at).getTime();
  const nowMs = Date.now();

  if (task.task_type === "interval" && task.interval_seconds) {
    return (nowMs - lastRun) >= task.interval_seconds * 1000;
  }

  if (task.task_type === "one_time") {
    return task.run_count === 0;
  }

  // Per cron, confronta con next_run_at
  if (task.next_run_at) {
    return nowMs >= new Date(task.next_run_at).getTime();
  }

  return false;
}

/**
 * Esegue un task specifico.
 * Questa funzione è il dispatcher che chiama il modulo e l'azione corretti.
 */
async function executeTask(task: OrchestratorTask): Promise<any> {
  const params = task.target_params ? JSON.parse(task.target_params) : {};

  // Il dispatcher sarà esteso man mano che i moduli vengono completati
  switch (`${task.target_module}/${task.target_action}`) {
    case "g-press/autopilot_cycle":
      return { status: "delegated", message: "Autopilot cycle delegated to G-PRESS" };

    case "g-call/campaign_cycle":
      return { status: "delegated", message: "Campaign cycle delegated to G-CALL" };

    case "orchestrator/recalculate_scores":
      return await recalculateAllScores();

    case "orchestrator/cleanup":
      return await performCleanup();

    default:
      logger.warn(`Unknown task action: ${task.target_module}/${task.target_action}`);
      return { status: "skipped", message: "Unknown action" };
  }
}

/**
 * Calcola il prossimo orario di esecuzione per un task.
 */
function calculateNextRun(task: OrchestratorTask): string {
  if (task.task_type === "interval" && task.interval_seconds) {
    return new Date(Date.now() + task.interval_seconds * 1000).toISOString();
  }
  return new Date(Date.now() + 3600 * 1000).toISOString(); // Default: 1 ora
}

/**
 * Ricalcola tutti i lead score nel database unificato.
 */
async function recalculateAllScores(): Promise<{ updated: number }> {
  const db = getDb();
  const { calculateLeadScore, calculateTier } = await import("@g-comm/shared");

  const contacts = await db.query<any>(`SELECT * FROM contacts WHERE is_active = 1`);
  let updated = 0;

  for (const contact of contacts.results) {
    const newScore = calculateLeadScore({
      press_emails_sent: contact.press_emails_sent,
      press_emails_opened: contact.press_emails_opened,
      press_emails_clicked: contact.press_emails_clicked,
      press_response_rate: contact.press_response_rate,
      call_attempts: contact.call_attempts,
      call_connected: contact.call_connected,
      call_sentiment_avg: contact.call_sentiment_avg,
      call_appointments_booked: contact.call_appointments_booked,
    });

    const newTier = calculateTier(newScore);

    if (newScore !== contact.lead_score || newTier !== contact.tier) {
      await db.update("contacts", contact.id, {
        lead_score: newScore,
        tier: newTier,
        unified_score: newScore,
      });
      updated++;
    }
  }

  return { updated };
}

/**
 * Pulizia e manutenzione periodica.
 */
async function performCleanup(): Promise<{ cleaned: number }> {
  const db = getDb();

  // Pulisci i rate limits scaduti
  await db.query(`DELETE FROM glaw_rate_limits WHERE daily_reset_at < datetime('now', '-2 days')`);

  // Pulisci le blacklist scadute
  await db.query(`DELETE FROM glaw_blacklist WHERE is_permanent = 0 AND expires_at < datetime('now')`);

  return { cleaned: 1 };
}

/**
 * Inizializza i task predefiniti del sistema.
 */
export async function initializeDefaultTasks(): Promise<void> {
  logger.info("Initializing default orchestrator tasks");

  const defaultTasks = [
    {
      name: "G-PRESS Autopilot Cycle",
      description: "Esegue il ciclo dell'autopilota G-PRESS ogni ora",
      task_type: "interval" as const,
      interval_seconds: 3600,
      target_module: "g-press",
      target_action: "autopilot_cycle",
    },
    {
      name: "G-CALL Campaign Cycle",
      description: "Esegue il ciclo delle campagne G-CALL ogni 30 minuti",
      task_type: "interval" as const,
      interval_seconds: 1800,
      target_module: "g-call",
      target_action: "campaign_cycle",
    },
    {
      name: "Recalculate Lead Scores",
      description: "Ricalcola tutti i lead score ogni 6 ore",
      task_type: "interval" as const,
      interval_seconds: 21600,
      target_module: "orchestrator",
      target_action: "recalculate_scores",
    },
    {
      name: "Daily Cleanup",
      description: "Pulizia e manutenzione giornaliera",
      task_type: "interval" as const,
      interval_seconds: 86400,
      target_module: "orchestrator",
      target_action: "cleanup",
    },
  ];

  for (const task of defaultTasks) {
    await registerTask(task);
  }

  logger.info(`${defaultTasks.length} default tasks initialized`);
}
