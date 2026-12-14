import "server-only";
import crypto from "node:crypto";
import { db, q } from "./db";
import { DATA } from "@/lib/reglementaire/data";

/**
 * Base réglementaire : tables reg_* (données de référence communes à toutes les entreprises).
 * Les données proviennent de src/lib/reglementaire/data (saisies depuis les sources, avec référence).
 * Elles sont rechargées quand leur empreinte change. Les vérifications faites par les utilisateurs
 * sont conservées à part (reg_verifications) et ne sont jamais écrasées par un rechargement.
 */
export const REG_SCHEMA = `
CREATE TABLE IF NOT EXISTS reg_meta (key text PRIMARY KEY, value text NOT NULL);
CREATE TABLE IF NOT EXISTS reg_secteurs (
  id text PRIMARY KEY, nom text NOT NULL, description text NOT NULL DEFAULT '', constat text,
  conventions jsonb NOT NULL DEFAULT '[]'::jsonb, ordre integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reg_textes (
  id text PRIMARY KEY, titre text NOT NULL, numero text, nature text NOT NULL, emetteur text NOT NULL,
  date_signature text, date_publication text, date_effet text, reference_jo text,
  secteurs jsonb NOT NULL DEFAULT '[]'::jsonb, portee text NOT NULL, statut text NOT NULL, fiabilite text NOT NULL,
  source_type text NOT NULL, data jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS reg_conventions (
  id text PRIMARY KEY, nom text NOT NULL, texte_id text NOT NULL, statut text NOT NULL, convention_paie text,
  secteurs jsonb NOT NULL DEFAULT '[]'::jsonb, fiabilite text NOT NULL, data jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS reg_classifications (
  id text PRIMARY KEY, convention_id text NOT NULL, rang integer NOT NULL, groupe text NOT NULL, categorie text NOT NULL,
  classe text, niveau text, echelon text, coefficient double precision, indice double precision,
  fiabilite text NOT NULL, data jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS reg_classif_conv ON reg_classifications(convention_id, rang);
CREATE TABLE IF NOT EXISTS reg_grilles (
  id text PRIMARY KEY, convention_id text NOT NULL, texte_id text NOT NULL, date_effet text, date_fin text,
  statut text NOT NULL, mode text NOT NULL, valeur_point double precision, fiabilite text NOT NULL, data jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS reg_salaires (
  grille_id text NOT NULL, classification_id text NOT NULL, convention_id text NOT NULL,
  montant double precision, indice double precision, fiabilite text NOT NULL, note text,
  PRIMARY KEY (grille_id, classification_id)
);
CREATE TABLE IF NOT EXISTS reg_avantages (
  id text PRIMARY KEY, convention_id text, texte_id text NOT NULL, type text NOT NULL, fiabilite text NOT NULL, data jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS reg_verifications (
  id bigserial PRIMARY KEY, entite text NOT NULL, entite_id text NOT NULL, fiabilite text, statut text,
  note text NOT NULL DEFAULT '', user_id text, user_name text NOT NULL DEFAULT '', company_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reg_verif_ent ON reg_verifications(entite, entite_id, created_at DESC);
`;

const g = globalThis as unknown as { __regReady?: Promise<void>; __regHash?: string };

let DATA_HASH: string | undefined;
const hash = () => crypto.createHash("sha256").update(JSON.stringify(DATA)).digest("hex").slice(0, 16);

async function seed() {
  const d = await db();
  await d.exec(REG_SCHEMA);
  const h = hash();
  const cur = (await d.query("SELECT value FROM reg_meta WHERE key='version'")).rows[0]?.value;
  if (cur === h) return;
  await d.transaction(async (t0) => {
    // Sur D1 les écritures sont regroupées (limite de requêtes par appel) ; sur PostgreSQL elles passent une à une.
    const pending: [string, unknown[]][] = [];
    const t = d.batch ? { query: async (s: string, p: unknown[] = []) => { pending.push([s, p]); return { rows: [] }; } } : t0;
    for (const tb of ["reg_salaires", "reg_grilles", "reg_classifications", "reg_avantages", "reg_conventions", "reg_textes", "reg_secteurs"])
      await t.query(`DELETE FROM ${tb}`);
    let i = 0;
    for (const s of DATA.secteurs)
      await t.query("INSERT INTO reg_secteurs (id,nom,description,constat,conventions,ordre) VALUES ($1,$2,$3,$4,$5,$6)",
        [s.id, s.nom, s.description, s.constat ?? null, JSON.stringify(s.conventions), i++]);
    for (const x of DATA.textes)
      await t.query(
        `INSERT INTO reg_textes (id,titre,numero,nature,emetteur,date_signature,date_publication,date_effet,reference_jo,secteurs,portee,statut,fiabilite,source_type,data)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [x.id, x.titre, x.numero ?? null, x.nature, x.emetteur, x.date_signature ?? null, x.date_publication ?? null, x.date_effet ?? null,
          x.reference_jo ?? null, JSON.stringify(x.secteurs), x.portee, x.statut, x.fiabilite,
          x.sources.some((s) => s.type === "officiel") ? "officiel" : "secondaire", JSON.stringify(x)]);
    for (const c of DATA.conventions)
      await t.query("INSERT INTO reg_conventions (id,nom,texte_id,statut,convention_paie,secteurs,fiabilite,data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
        [c.id, c.nom, c.texte_id, c.statut, c.convention_paie ?? null, JSON.stringify(c.secteurs), c.fiabilite, JSON.stringify(c)]);
    for (const c of DATA.classifications)
      await t.query(
        `INSERT INTO reg_classifications (id,convention_id,rang,groupe,categorie,classe,niveau,echelon,coefficient,indice,fiabilite,data)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [c.id, c.convention_id, c.rang, c.groupe, c.categorie, c.classe ?? null, c.niveau ?? null, c.echelon ?? null,
          c.coefficient ?? null, c.indice ?? null, c.fiabilite, JSON.stringify(c)]);
    for (const gr of DATA.grilles) {
      const { lignes, ...rest } = gr;
      await t.query(
        "INSERT INTO reg_grilles (id,convention_id,texte_id,date_effet,date_fin,statut,mode,valeur_point,fiabilite,data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
        [gr.id, gr.convention_id, gr.texte_id, gr.date_effet ?? null, gr.date_fin ?? null, gr.statut, gr.mode, gr.valeur_point ?? null, gr.fiabilite, JSON.stringify(rest)]);
      for (const l of lignes)
        await t.query(
          "INSERT INTO reg_salaires (grille_id,classification_id,convention_id,montant,indice,fiabilite,note) VALUES ($1,$2,$3,$4,$5,$6,$7)",
          [gr.id, l.classification_id, gr.convention_id, l.montant, l.indice ?? null, l.fiabilite, l.note ?? null]);
    }
    for (const a of DATA.avantages)
      await t.query("INSERT INTO reg_avantages (id,convention_id,texte_id,type,fiabilite,data) VALUES ($1,$2,$3,$4,$5,$6)",
        [a.id, a.convention_id, a.texte_id, a.type, a.fiabilite, JSON.stringify(a)]);
    await t.query("INSERT INTO reg_meta (key,value) VALUES ('version',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [h]);
    await t.query("INSERT INTO reg_meta (key,value) VALUES ('charge_le',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [new Date().toISOString()]);
    if (d.batch && pending.length) await d.batch(pending);
  });
}

/** Crée les tables et charge les données de référence si nécessaire (une fois par processus et par version des données). */
export function ensureReg(): Promise<void> {
  const h = (DATA_HASH ??= hash());
  if (!g.__regReady || g.__regHash !== h) {
    g.__regHash = h;
    g.__regReady = seed().catch((e) => { g.__regReady = undefined; throw e; });
  }
  return g.__regReady;
}

/** Dernière vérification humaine de chaque élément (entite:id → ligne). */
export async function dernieresVerifications() {
  await ensureReg();
  const rows = await q<any>(
    `SELECT entite, entite_id, fiabilite, statut, note, user_name, created_at FROM (
       SELECT v.*, ROW_NUMBER() OVER (PARTITION BY entite, entite_id ORDER BY created_at DESC) AS rn FROM reg_verifications v
     ) x WHERE rn = 1 ORDER BY entite, entite_id`);
  return rows;
}

export interface MinimumApplicable {
  classification_id: string;
  convention_id: string;
  grille_id: string;
  grille: string;
  date_effet: string | null;
  montant: number | null;
  fiabilite: string;
  note: string | null;
}

/** Minimum conventionnel applicable à une date (grille en vigueur la plus récente dont la date d'effet est passée). */
export async function minimumsApplicables(classificationIds: string[], date = new Date().toISOString().slice(0, 10)): Promise<Map<string, MinimumApplicable>> {
  await ensureReg();
  const out = new Map<string, MinimumApplicable>();
  if (!classificationIds.length) return out;
  const rows = await q<any>(
    `SELECT s.classification_id, s.convention_id, s.grille_id, s.montant, s.fiabilite, s.note, g.date_effet, g.data->>'intitule' AS grille
     FROM reg_salaires s JOIN reg_grilles g ON g.id=s.grille_id
     WHERE s.classification_id = ANY($1) AND g.statut <> 'abroge'
       AND (g.date_effet IS NULL OR g.date_effet <= $2) AND (g.date_fin IS NULL OR g.date_fin >= $2)
     ORDER BY s.classification_id, g.date_effet DESC NULLS LAST`, [classificationIds, date]);
  for (const r of rows) if (!out.has(r.classification_id)) out.set(r.classification_id, r);
  return out;
}
