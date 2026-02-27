/**
 * G-LAW Policy Manager
 * =====================
 * Gestione delle policy di compliance configurabili.
 * Le policy definiscono le regole che G-LAW applica a ogni azione.
 */

import { getDb, GCommLogger, now, type GLawPolicy, type GCommModule } from "@g-comm/shared";

const logger = new GCommLogger("G-LAW:Policies");

/**
 * Recupera tutte le policy attive.
 */
export async function getActivePolicies(module?: GCommModule): Promise<GLawPolicy[]> {
  const db = getDb();

  if (module) {
    return db.findAll<GLawPolicy>(
      "glaw_policies",
      undefined,
      { orderBy: "priority ASC" }
    );
  }

  const result = await db.query<GLawPolicy>(
    `SELECT * FROM glaw_policies WHERE is_active = 1 ORDER BY priority ASC`
  );
  return result.results || [];
}

/**
 * Crea una nuova policy.
 */
export async function createPolicy(params: {
  name: string;
  description?: string;
  module: GCommModule | "all";
  rule_type: string;
  rule_config: Record<string, any>;
  priority?: number;
}): Promise<number | null> {
  const db = getDb();

  return db.insert("glaw_policies", {
    name: params.name,
    description: params.description || "",
    module: params.module,
    rule_type: params.rule_type,
    rule_config: JSON.stringify(params.rule_config),
    is_active: 1,
    priority: params.priority || 100,
    created_at: now(),
    updated_at: now(),
  });
}

/**
 * Aggiorna una policy esistente.
 */
export async function updatePolicy(policyId: number, updates: Partial<{
  description: string;
  rule_config: Record<string, any>;
  is_active: boolean;
  priority: number;
}>): Promise<boolean> {
  const db = getDb();
  const data: Record<string, any> = {};

  if (updates.description !== undefined) data.description = updates.description;
  if (updates.rule_config !== undefined) data.rule_config = JSON.stringify(updates.rule_config);
  if (updates.is_active !== undefined) data.is_active = updates.is_active ? 1 : 0;
  if (updates.priority !== undefined) data.priority = updates.priority;

  return db.update("glaw_policies", policyId, data);
}

/**
 * Disattiva una policy (non la elimina, per audit trail).
 */
export async function deactivatePolicy(policyId: number): Promise<boolean> {
  return updatePolicy(policyId, { is_active: false });
}
