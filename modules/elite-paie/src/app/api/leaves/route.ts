import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, q1, uid } from "@/server/db";
import { HttpError, audit, requireCtx } from "@/server/auth";
import { loadEmployee } from "@/server/employees";
import { LEAVE_TYPES, droitsConges, joursOuvrables } from "@/lib/hr";
import { companySettings } from "@/lib/company";

export const dynamic = "force-dynamic";
const d8 = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date AAAA-MM-JJ");
const schema = z.object({
  employee_id: z.string().min(1, "employé obligatoire"),
  type: z.enum(Object.keys(LEAVE_TYPES) as [keyof typeof LEAVE_TYPES, ...(keyof typeof LEAVE_TYPES)[]]),
  date_debut: d8,
  date_fin: d8,
  notes: z.string().max(1000).default(""),
}).refine((v) => v.date_fin >= v.date_debut, { path: ["date_fin"], message: "doit être après la date de début" });

/**
 * Soldes de congé annuel à date : droits acquis depuis le dernier congé (ou l'embauche, 3 ans au plus),
 * moins les congés annuels validés depuis, moins les demandes en attente (réservées).
 * Maladie, maternité et sans solde ne touchent pas ce solde.
 */
export const GET = api(async () => {
  const c = await requireCtx("leaves.view");
  const leaves = await q<any>(
    `SELECT l.*, e.nom, e.prenom, e.matricule FROM leaves l JOIN employees e ON e.id=l.employee_id
     WHERE l.company_id=$1 ORDER BY l.date_debut DESC`, [c.company.id]);
  const emps = await q<any>("SELECT id, nom, prenom, matricule, date_embauche, dernier_conge, conges_report FROM employees WHERE company_id=$1 AND statut='actif' ORDER BY nom", [c.company.id]);
  const S = companySettings(c.company);
  const today = new Date();
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const soldes = emps.map((e) => {
    const d = droitsConges({ dateEmbauche: e.date_embauche, dernierConge: e.dernier_conge, ref: today, majoration: S.majorationConges });
    const annuels = leaves.filter((l) => l.employee_id === e.id && l.type === "annuel" && l.date_debut >= d.depuis);
    const pris = annuels.filter((l) => l.statut === "valide").reduce((s, l) => s + Number(l.jours), 0);
    const reserve = annuels.filter((l) => l.statut === "en_attente").reduce((s, l) => s + Number(l.jours), 0);
    const report = Number(e.conges_report) || 0;
    return {
      employee_id: e.id, nom: e.nom, prenom: e.prenom, matricule: e.matricule,
      depuis: d.depuis, dernier_conge: e.dernier_conge, prescrit: d.prescrit, droit_annuel: d.droitAnnuel,
      acquis: r2(d.acquis + report), report, pris, reserve, restant: r2(d.acquis + report - pris - reserve),
    };
  });
  return json({ leaves, soldes });
});

export const POST = api(async (req: Request) => {
  const c = await requireCtx("leaves.edit");
  const v = schema.parse(await body(req));
  const e = await loadEmployee(c.company.id, v.employee_id);
  const overlap = await q1(
    `SELECT 1 FROM leaves WHERE company_id=$1 AND employee_id=$2 AND statut<>'refuse' AND date_debut<=$4 AND date_fin>=$3`,
    [c.company.id, e.id, v.date_debut, v.date_fin]);
  if (overlap) throw new HttpError(409, "Cette période chevauche un congé déjà saisi pour cet employé.");
  const jours = v.type === "maternite"
    ? Math.round((+new Date(v.date_fin) - +new Date(v.date_debut)) / 86400000) + 1
    : joursOuvrables(v.date_debut, v.date_fin);
  const id = uid();
  await q(`INSERT INTO leaves (id,company_id,employee_id,type,date_debut,date_fin,jours,notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, c.company.id, e.id, v.type, v.date_debut, v.date_fin, jours, v.notes]);
  await audit(c.company.id, c.user.id, "Demande de congé saisie", `${LEAVE_TYPES[v.type]} — ${e.prenom} ${e.nom} (${jours} j)`);
  let avertissement: string | null = null;
  if (v.type === "annuel") {
    const d = droitsConges({ dateEmbauche: e.date_embauche, dernierConge: e.dernier_conge, ref: new Date(), majoration: companySettings(c.company).majorationConges });
    const used = await q1<any>(
      "SELECT COALESCE(sum(jours),0)::float AS j FROM leaves WHERE company_id=$1 AND employee_id=$2 AND type='annuel' AND statut<>'refuse' AND date_debut>=$3",
      [c.company.id, e.id, d.depuis]);
    const restant = Math.round((d.acquis + (Number(e.conges_report) || 0) - Number(used?.j || 0)) * 100) / 100;
    if (restant < 0) avertissement = `Solde dépassé : il manque ${Math.abs(restant).toLocaleString("fr-FR")} jour(s) à ${e.prenom} ${e.nom}.`;
  }
  return json({ id, jours, avertissement }, 201);
});

export const PUT = api(async (req: Request) => {
  const c = await requireCtx("leaves.edit");
  const d = await body<any>(req);
  const l = await q1<any>("SELECT * FROM leaves WHERE company_id=$1 AND id=$2", [c.company.id, String(d.id)]);
  if (!l) throw new HttpError(404, "Demande introuvable.");
  const statut = z.enum(["valide", "refuse", "en_attente"]).parse(d.statut);
  await q("UPDATE leaves SET statut=$3, decided_by=$4 WHERE company_id=$1 AND id=$2", [c.company.id, l.id, statut, c.user.id]);
  await audit(c.company.id, c.user.id, statut === "valide" ? "Congé validé" : statut === "refuse" ? "Congé refusé" : "Congé remis en attente",
    `${LEAVE_TYPES[l.type as keyof typeof LEAVE_TYPES]} du ${l.date_debut} au ${l.date_fin}`);
  return json({ ok: true });
});

/** Date du dernier congé d'un salarié (point de départ de l'acquisition) et report manuel. */
export const PATCH = api(async (req: Request) => {
  const c = await requireCtx("leaves.edit");
  const d = z.object({
    employee_id: z.string().min(1),
    dernier_conge: d8.nullable().or(z.literal("").transform(() => null)),
    conges_report: z.coerce.number().min(-365).max(365).default(0),
  }).parse(await body(req));
  if (d.dernier_conge && d.dernier_conge > new Date().toISOString().slice(0, 10)) throw new HttpError(400, "La date du dernier congé ne peut pas être dans le futur.");
  const e = await loadEmployee(c.company.id, d.employee_id);
  await q("UPDATE employees SET dernier_conge=$3, conges_report=$4, updated_at=now() WHERE company_id=$1 AND id=$2", [c.company.id, e.id, d.dernier_conge, d.conges_report]);
  await audit(c.company.id, c.user.id, "Point de départ des congés modifié", `${e.prenom} ${e.nom}`);
  return json({ ok: true });
});

export const DELETE = api(async (req: Request) => {
  const c = await requireCtx("leaves.edit");
  await q("DELETE FROM leaves WHERE company_id=$1 AND id=$2", [c.company.id, new URL(req.url).searchParams.get("id")]);
  await audit(c.company.id, c.user.id, "Congé supprimé");
  return json({ ok: true });
});
