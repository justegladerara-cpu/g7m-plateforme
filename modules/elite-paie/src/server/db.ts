import "server-only";
import path from "node:path";
import fs from "node:fs";
import { SCHEMA } from "./schema";

/**
 * Accès PostgreSQL.
 * - Si DATABASE_URL est défini : serveur PostgreSQL classique (pg).
 * - Sinon : PostgreSQL embarqué (PGlite) stocké dans ./data/pgdata — aucune installation requise.
 */
type Row = Record<string, any>;
import type { Driver } from "./db-d1";

/** Vrai dans la version Cloudflare (valeur figée à la compilation). */
export const ON_CLOUDFLARE = process.env.NEXT_PUBLIC_TARGET === "cloudflare";

/** Liaisons Cloudflare (D1, R2, secrets) de la requête en cours. */
export async function cfEnv(): Promise<Record<string, any>> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  return (await getCloudflareContext({ async: true })).env as Record<string, any>;
}

export const DATA_DIR = path.resolve(process.env.ELITE_DATA_DIR || path.join(process.cwd(), "data"));

const g = globalThis as unknown as { __eliteDb?: Promise<Driver> };

async function createDriver(): Promise<Driver> {
  if (ON_CLOUDFLARE) {
    const { createD1Driver } = await import("./db-d1");
    const d = createD1Driver((await cfEnv()).DB);
    await d.exec(SCHEMA);
    return d;
  }
  return createNodeDriver();
}

async function createNodeDriver(): Promise<Driver> {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const d: Driver = {
      query: (sql, params) => pool.query(sql, params as any[]),
      exec: (sql) => pool.query(sql),
      async transaction(fn) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const tx: Driver = {
            query: (s, p) => client.query(s, p as any[]),
            exec: (s) => client.query(s),
            transaction: (f) => f(tx),
          };
          const res = await fn(tx);
          await client.query("COMMIT");
          return res;
        } catch (e) {
          await client.query("ROLLBACK");
          throw e;
        } finally {
          client.release();
        }
      },
    };
    await d.exec(SCHEMA);
    return d;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = await PGlite.create(path.join(DATA_DIR, "pgdata"));
  let chain: Promise<unknown> = Promise.resolve();
  // PGlite n'a qu'une connexion : on sérialise les transactions.
  const d: Driver = {
    query: (sql, params) => pg.query(sql, params) as Promise<{ rows: Row[] }>,
    exec: (sql) => pg.exec(sql),
    transaction<T>(fn: (tx: Driver) => Promise<T>): Promise<T> {
      const run = () =>
        pg.transaction(async (t) => {
          const tx: Driver = {
            query: (s, p) => t.query(s, p) as Promise<{ rows: Row[] }>,
            exec: (s) => t.exec(s),
            transaction: (f) => f(tx),
          };
          return fn(tx);
        }) as Promise<T>;
      const p = chain.then(run, run);
      chain = p.catch(() => undefined);
      return p;
    },
  };
  await d.exec(SCHEMA);
  return d;
}

export function db(): Promise<Driver> {
  if (!g.__eliteDb) g.__eliteDb = createDriver().catch((e) => {
    g.__eliteDb = undefined;
    throw e;
  });
  return g.__eliteDb;
}

export async function q<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await (await db()).query(sql, params)).rows as T[];
}

export async function q1<T = Row>(sql: string, params: unknown[] = []): Promise<T | null> {
  return ((await q<T>(sql, params))[0] ?? null) as T | null;
}

export async function tx<T>(fn: (t: Driver) => Promise<T>): Promise<T> {
  return (await db()).transaction(fn);
}

export const uid = () => crypto.randomUUID();
