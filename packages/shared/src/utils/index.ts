/**
 * G-COMM Shared Utilities
 * ========================
 * Utilità condivise tra tutti i moduli.
 */

/**
 * Logger strutturato per G-COMM.
 * Ogni log include il modulo di origine per tracciabilità.
 */
export class GCommLogger {
  private module: string;

  constructor(module: string) {
    this.module = module;
  }

  info(message: string, data?: any) {
    console.log(`[G-COMM][${this.module}] ${message}`, data ? JSON.stringify(data) : "");
  }

  warn(message: string, data?: any) {
    console.warn(`[G-COMM][${this.module}] WARNING: ${message}`, data ? JSON.stringify(data) : "");
  }

  error(message: string, error?: any) {
    console.error(`[G-COMM][${this.module}] ERROR: ${message}`, error ? String(error) : "");
  }

  audit(action: string, result: string, data?: any) {
    console.log(`[G-COMM][${this.module}][AUDIT] ${action} -> ${result}`, data ? JSON.stringify(data) : "");
  }
}

/**
 * Genera un timestamp ISO 8601 corrente.
 */
export function now(): string {
  return new Date().toISOString();
}

/**
 * Verifica se un orario è dentro la finestra di invio.
 */
export function isWithinSendingWindow(
  windowStart: string = "08:00",
  windowEnd: string = "20:00",
  timezone: string = "Europe/Rome"
): boolean {
  try {
    const nowInTz = new Date().toLocaleString("en-US", { timeZone: timezone });
    const currentDate = new Date(nowInTz);
    const currentMinutes = currentDate.getHours() * 60 + currentDate.getMinutes();

    const [startH, startM] = windowStart.split(":").map(Number);
    const [endH, endM] = windowEnd.split(":").map(Number);

    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  } catch {
    return true; // In caso di errore, permetti l'azione
  }
}

/**
 * Calcola il Lead Score unificato (0-100) basato su metriche cross-module.
 */
export function calculateLeadScore(params: {
  press_emails_sent?: number;
  press_emails_opened?: number;
  press_emails_clicked?: number;
  press_response_rate?: number;
  call_attempts?: number;
  call_connected?: number;
  call_sentiment_avg?: number;
  call_appointments_booked?: number;
}): number {
  let score = 0;

  // G-PRESS component (max 50 points)
  if (params.press_emails_sent && params.press_emails_sent > 0) {
    const openRate = (params.press_emails_opened || 0) / params.press_emails_sent;
    const clickRate = (params.press_emails_clicked || 0) / params.press_emails_sent;
    score += Math.min(openRate * 30, 20); // Max 20 from opens
    score += Math.min(clickRate * 50, 15); // Max 15 from clicks
    score += Math.min((params.press_response_rate || 0) * 15, 15); // Max 15 from responses
  }

  // G-CALL component (max 50 points)
  if (params.call_attempts && params.call_attempts > 0) {
    const connectRate = (params.call_connected || 0) / params.call_attempts;
    score += Math.min(connectRate * 20, 15); // Max 15 from connections
    score += Math.min(((params.call_sentiment_avg || 0) + 1) * 10, 20); // Max 20 from sentiment (-1 to 1)
    score += Math.min((params.call_appointments_booked || 0) * 5, 15); // Max 15 from appointments
  }

  return Math.round(Math.min(score, 100));
}

/**
 * Determina il tier basato sul lead score.
 */
export function calculateTier(leadScore: number): "S" | "A" | "B" | "C" | "D" {
  if (leadScore >= 80) return "S";
  if (leadScore >= 60) return "A";
  if (leadScore >= 40) return "B";
  if (leadScore >= 20) return "C";
  return "D";
}

/**
 * Delay utility per rate limiting.
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry con backoff esponenziale.
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error | undefined;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (i < maxRetries - 1) {
        await delay(baseDelay * Math.pow(2, i));
      }
    }
  }

  throw lastError;
}
