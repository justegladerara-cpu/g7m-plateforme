import "server-only";

/**
 * Pilote Cloudflare D1 (SQLite) pour la version en ligne.
 * Le code de l'application écrit du SQL PostgreSQL ; ce module le traduit au vol vers SQLite
 * (paramètres $n, now(), casts ::, jsonb, = ANY($n)) et remet les lignes lues au format attendu
 * (JSON décodé, booléens, dates). En local, PGlite reste utilisé et ce fichier n'intervient pas.
 */
type Row = Record<string, any>;
export interface D1Like {
  prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results: Row[] }>; run(): Promise<unknown> } };
  exec(sql: string): Promise<unknown>;
  batch(stmts: unknown[]): Promise<unknown>;
}
export interface Driver {
  query(sql: string, params?: unknown[]): Promise<{ rows: Row[] }>;
  exec(sql: string): Promise<unknown>;
  transaction<T>(fn: (tx: Driver) => Promise<T>): Promise<T>;
  /** Écritures groupées en un aller-retour (D1). Absent sur PostgreSQL. */
  batch?(list: [string, unknown[]][]): Promise<void>;
}

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const JSON_COLS = new Set(["settings", "data", "conventions", "secteurs"]);
const BOOL_COLS = new Set(["is_owner", "essai_renouvele"]);
const DATE_COLS = new Set(["created_at", "updated_at", "expires_at", "locked_until", "used_at"]);

/** Traduit une requête PostgreSQL de l'application en SQLite. */
export function toSqlite(sql: string): string {
  return sql
    .replace(/=\s*ANY\(\s*\$(\d+)\s*\)/gi, "IN (SELECT value FROM json_each(?$1))")
    .replace(/\$(\d+)/g, "?$1")
    .replace(/DEFAULT now\(\)/gi, `DEFAULT (${NOW})`)
    .replace(/\bnow\(\)/gi, NOW)
    .replace(/'([^']*)'::jsonb/gi, "'$1'")
    .replace(/::(?:int|integer|bigint|float|numeric|text|jsonb|date|double precision)\b/gi, "");
}

/** Traduit le schéma PostgreSQL (CREATE TABLE / INDEX / ALTER) en instructions SQLite. */
export function schemaToSqlite(schema: string): { create: string[]; alter: string[] } {
  const stmts = schema.split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean);
  const create: string[] = [], alter: string[] = [];
  for (let s of stmts) {
    s = s
      .replace(/'([^']*)'::jsonb/gi, "'$1'")
      .replace(/\bbigserial PRIMARY KEY\b/gi, "INTEGER PRIMARY KEY AUTOINCREMENT")
      .replace(/\btimestamptz\b/gi, "text")
      .replace(/\bjsonb\b/gi, "text")
      .replace(/\bboolean NOT NULL DEFAULT false\b/gi, "integer NOT NULL DEFAULT 0")
      .replace(/\bboolean NOT NULL DEFAULT true\b/gi, "integer NOT NULL DEFAULT 1")
      .replace(/\bboolean\b/gi, "integer")
      .replace(/DEFAULT now\(\)/gi, `DEFAULT (${NOW})`)
      .replace(/'([^']*)'::jsonb/gi, "'$1'");
    const m = s.match(/^ALTER TABLE (\w+) ADD COLUMN IF NOT EXISTS (.+)$/is);
    if (m) alter.push(`ALTER TABLE ${m[1]} ADD COLUMN ${m[2]}`);
    else create.push(s);
  }
  return { create, alter };
}

function param(v: unknown): unknown {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v) || (v && typeof v === "object" && !(v instanceof ArrayBuffer) && !ArrayBuffer.isView(v))) return JSON.stringify(v);
  return v;
}

function normalize(r: Row): Row {
  for (const k in r) {
    const v = r[k];
    if (v == null) continue;
    if (JSON_COLS.has(k) && typeof v === "string") {
      try { r[k] = JSON.parse(v); } catch { /* texte brut */ }
    } else if (BOOL_COLS.has(k) && typeof v === "number") r[k] = v === 1;
    else if (DATE_COLS.has(k) && typeof v === "string") {
      const d = new Date(v.includes("T") || v.endsWith("Z") ? v : v.replace(" ", "T") + "Z");
      if (!isNaN(+d)) r[k] = d;
    }
  }
  return r;
}

/** Les mots-clés suivis de RETURNING ou SELECT renvoient des lignes ; les autres sont exécutés avec run(). */
export function createD1Driver(d1: D1Like): Driver {
  const query = async (sql: string, params: unknown[] = []) => {
    const s = toSqlite(sql);
    const stmt = d1.prepare(s).bind(...params.map(param));
    const res = await stmt.all();
    return { rows: (res.results || []).map(normalize) };
  };
  const exec = async (sql: string) => {
    const { create, alter } = schemaToSqlite(sql);
    if (create.length) await d1.batch(create.map((c) => d1.prepare(c)));
    for (const a of alter) {
      try { await d1.prepare(a).bind().run(); } catch (e: any) {
        if (!/duplicate column/i.test(String(e?.message || e))) throw e;
      }
    }
  };
  const driver: Driver = {
    query,
    exec,
    // D1 n'offre pas de transaction interactive : les requêtes s'exécutent dans l'ordre, sans annulation globale.
    transaction: (fn) => fn(driver),
    async batch(list) {
      for (let i = 0; i < list.length; i += 50)
        await d1.batch(list.slice(i, i + 50).map(([s, p]) => d1.prepare(toSqlite(s)).bind(...p.map(param))));
    },
  };
  return driver;
}
