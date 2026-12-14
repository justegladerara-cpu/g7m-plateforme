import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q } from "@/server/db";
import { HttpError, audit, requireCtx } from "@/server/auth";
import { ensureReg } from "@/server/reglementaire";

export const dynamic = "force-dynamic";

const schema = z.object({
  entite: z.enum(["texte", "convention", "classification", "grille", "salaire", "avantage", "document"]),
  entite_id: z.string().trim().min(1).max(200),
  fiabilite: z.enum(["verifie", "non_verifie", "non_retrouve"]).optional(),
  statut: z.enum(["en_vigueur", "modifie", "abroge", "a_verifier"]).optional(),
  note: z.string().trim().max(2000).default(""),
});

/** Historique des vérifications d'un élément. */
export const GET = api(async (req: Request) => {
  await requireCtx();
  await ensureReg();
  const u = new URL(req.url);
  const entite = u.searchParams.get("entite") || "";
  const id = u.searchParams.get("id") || "";
  const rows = await q<any>(
    "SELECT entite, entite_id, fiabilite, statut, note, user_name, created_at FROM reg_verifications WHERE entite=$1 AND entite_id=$2 ORDER BY created_at DESC",
    [entite, id]);
  return json({ historique: rows });
});

/** Enregistre une vérification humaine (contrôle sur l'original). Ne modifie jamais les données sources ni les salaires. */
export const POST = api(async (req: Request) => {
  const c = await requireCtx("company.manage");
  await ensureReg();
  const p = schema.safeParse(await body(req));
  if (!p.success) throw new HttpError(400, "Données de vérification invalides.");
  const v = p.data;
  if (!v.fiabilite && !v.statut && !v.note) throw new HttpError(400, "Indiquez un constat ou une note.");
  await q(
    "INSERT INTO reg_verifications (entite, entite_id, fiabilite, statut, note, user_id, user_name, company_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
    [v.entite, v.entite_id, v.fiabilite ?? null, v.statut ?? null, v.note, c.user.id, c.user.name, c.company?.id ?? null]);
  await audit(c.company?.id ?? null, c.user.id, "reglementaire.verification", `${v.entite} ${v.entite_id} : ${v.fiabilite ?? ""} ${v.statut ?? ""} ${v.note}`.trim());
  return json({ ok: true });
});
