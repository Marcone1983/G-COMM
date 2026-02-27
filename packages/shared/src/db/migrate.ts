/**
 * G-COMM Database Migration
 * ==========================
 * Inizializza TUTTE le tabelle del sistema G-COMM su Cloudflare D1.
 * Eseguire con: pnpm --filter @g-comm/shared db:migrate
 */

import { getDb } from "./client";
import { ALL_TABLES } from "./schema";

async function migrate() {
  console.log("===========================================");
  console.log("G-COMM Database Migration");
  console.log("===========================================");
  console.log(`Tabelle da creare: ${ALL_TABLES.length}`);
  console.log("");

  const db = getDb();

  let success = 0;
  let failed = 0;

  for (const sql of ALL_TABLES) {
    // Estrai il nome della tabella dal SQL
    const match = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/);
    const tableName = match ? match[1] : "unknown";

    const result = await db.query(sql);
    if (result.success) {
      console.log(`  [OK] ${tableName}`);
      success++;
    } else {
      console.error(`  [FAIL] ${tableName}: ${result.error}`);
      failed++;
    }
  }

  // Inserisci stato autopilot iniziale se non esiste
  await db.query("INSERT OR IGNORE INTO autopilot_state (id, is_active) VALUES (1, 0)");

  // Inserisci policy G-LAW di default
  const defaultPolicies = [
    {
      name: "max_emails_per_contact_per_day",
      description: "Massimo numero di email per contatto al giorno",
      module: "g-press",
      rule_type: "rate_limit",
      rule_config: JSON.stringify({ max: 1, period: "day", action: "email" }),
    },
    {
      name: "max_calls_per_contact_per_day",
      description: "Massimo numero di chiamate per contatto al giorno",
      module: "g-call",
      rule_type: "rate_limit",
      rule_config: JSON.stringify({ max: 2, period: "day", action: "call" }),
    },
    {
      name: "sending_window",
      description: "Finestra oraria per invio email e chiamate",
      module: "all",
      rule_type: "time_window",
      rule_config: JSON.stringify({ start: "08:00", end: "20:00", timezone: "Europe/Rome" }),
    },
    {
      name: "blacklist_check",
      description: "Controlla la blacklist prima di ogni azione",
      module: "all",
      rule_type: "blacklist",
      rule_config: JSON.stringify({ enabled: true }),
    },
    {
      name: "content_tone_check",
      description: "Verifica il tono dei contenuti generati dall'AI",
      module: "all",
      rule_type: "content_policy",
      rule_config: JSON.stringify({ forbidden_tones: ["aggressive", "misleading"], max_urgency_level: 3 }),
    },
  ];

  for (const policy of defaultPolicies) {
    await db.query(
      `INSERT OR IGNORE INTO glaw_policies (name, description, module, rule_type, rule_config) VALUES (?, ?, ?, ?, ?)`,
      [policy.name, policy.description, policy.module, policy.rule_type, policy.rule_config]
    );
  }

  console.log("");
  console.log("===========================================");
  console.log(`Migrazione completata: ${success} OK, ${failed} FAIL`);
  console.log("===========================================");
}

migrate().catch(console.error);
