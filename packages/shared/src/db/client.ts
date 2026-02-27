/**
 * G-COMM Unified D1 Database Client
 * ===================================
 * Client unificato per Cloudflare D1.
 * Tutti i moduli (G-PRESS, G-CALL, G-LAW, Orchestrator) usano questo client.
 * 
 * Il database è UNICO e CONDIVISO — il cuore dell'invenzione.
 */

export interface D1Config {
  accountId: string;
  databaseId: string;
  apiToken: string;
}

export interface D1QueryResult<T = any> {
  success: boolean;
  results: T[];
  meta?: {
    changes: number;
    last_row_id: number;
    rows_read: number;
    rows_written: number;
  };
  error?: string;
}

/**
 * Client per il database Cloudflare D1 condiviso di G-COMM.
 * Singleton: una sola istanza per tutto il sistema.
 */
export class GCommD1Client {
  private config: D1Config;
  private baseUrl: string;

  constructor(config?: Partial<D1Config>) {
    this.config = {
      accountId: config?.accountId || process.env.CLOUDFLARE_ACCOUNT_ID || "",
      databaseId: config?.databaseId || process.env.CLOUDFLARE_D1_DATABASE_ID || "",
      apiToken: config?.apiToken || process.env.CLOUDFLARE_D1_TOKEN || "",
    };

    this.baseUrl = `https://api.cloudflare.com/client/v4/accounts/${this.config.accountId}/d1/database/${this.config.databaseId}`;
  }

  /**
   * Esegue una query SQL sul database D1 condiviso.
   */
  async query<T = any>(sql: string, params: any[] = []): Promise<D1QueryResult<T>> {
    try {
      const response = await fetch(`${this.baseUrl}/query`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.config.apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ sql, params }),
      });

      const data = await response.json() as any;

      if (!data.success) {
        console.error("[G-COMM D1] Query error:", data.errors);
        return {
          success: false,
          results: [],
          error: data.errors?.[0]?.message || "Query failed",
        };
      }

      return {
        success: true,
        results: data.result?.[0]?.results || [],
        meta: data.result?.[0]?.meta,
      };
    } catch (error) {
      console.error("[G-COMM D1] Connection error:", error);
      return {
        success: false,
        results: [],
        error: String(error),
      };
    }
  }

  /**
   * Esegue un batch di query SQL (utile per migrazioni e inizializzazione).
   */
  async batch(queries: string[]): Promise<boolean> {
    for (const sql of queries) {
      const result = await this.query(sql);
      if (!result.success) {
        console.error("[G-COMM D1] Batch query failed:", result.error, "SQL:", sql.substring(0, 100));
        return false;
      }
    }
    return true;
  }

  /**
   * Inserisce un record e restituisce l'ID.
   */
  async insert(table: string, data: Record<string, any>): Promise<number | null> {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map(() => "?").join(", ");
    const sql = `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${placeholders})`;

    const result = await this.query(sql, values);
    if (result.success && result.meta) {
      return result.meta.last_row_id;
    }
    return null;
  }

  /**
   * Aggiorna un record per ID.
   */
  async update(table: string, id: number, data: Record<string, any>): Promise<boolean> {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClause = keys.map((k) => `${k} = ?`).join(", ");
    const sql = `UPDATE ${table} SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;

    const result = await this.query(sql, [...values, id]);
    return result.success;
  }

  /**
   * Trova un record per ID.
   */
  async findById<T = any>(table: string, id: number): Promise<T | null> {
    const result = await this.query<T>(`SELECT * FROM ${table} WHERE id = ?`, [id]);
    return result.results?.[0] || null;
  }

  /**
   * Trova tutti i record con filtri opzionali.
   */
  async findAll<T = any>(
    table: string,
    where?: Record<string, any>,
    options?: { limit?: number; offset?: number; orderBy?: string }
  ): Promise<T[]> {
    let sql = `SELECT * FROM ${table}`;
    const params: any[] = [];

    if (where && Object.keys(where).length > 0) {
      const conditions = Object.entries(where).map(([key, value]) => {
        params.push(value);
        return `${key} = ?`;
      });
      sql += ` WHERE ${conditions.join(" AND ")}`;
    }

    if (options?.orderBy) {
      sql += ` ORDER BY ${options.orderBy}`;
    }

    if (options?.limit) {
      sql += ` LIMIT ?`;
      params.push(options.limit);
    }

    if (options?.offset) {
      sql += ` OFFSET ?`;
      params.push(options.offset);
    }

    const result = await this.query<T>(sql, params);
    return result.results || [];
  }

  /**
   * Conta i record con filtri opzionali.
   */
  async count(table: string, where?: Record<string, any>): Promise<number> {
    let sql = `SELECT COUNT(*) as count FROM ${table}`;
    const params: any[] = [];

    if (where && Object.keys(where).length > 0) {
      const conditions = Object.entries(where).map(([key, value]) => {
        params.push(value);
        return `${key} = ?`;
      });
      sql += ` WHERE ${conditions.join(" AND ")}`;
    }

    const result = await this.query<{ count: number }>(sql, params);
    return result.results?.[0]?.count || 0;
  }

  /**
   * Elimina un record per ID.
   */
  async delete(table: string, id: number): Promise<boolean> {
    const result = await this.query(`DELETE FROM ${table} WHERE id = ?`, [id]);
    return result.success;
  }
}

// Singleton instance
let _instance: GCommD1Client | null = null;

/**
 * Ottiene l'istanza singleton del client D1 di G-COMM.
 * Tutti i moduli devono usare questa funzione.
 */
export function getDb(config?: Partial<D1Config>): GCommD1Client {
  if (!_instance) {
    _instance = new GCommD1Client(config);
  }
  return _instance;
}
