import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, tx, uid } from "@/server/db";
import { audit, requireCtx } from "@/server/auth";
import { employeeSchema } from "@/server/validators";
import { EMPLOYEE_FIELDS } from "@/server/validators";

export const dynamic = "force-dynamic";
const FORMAT = "elite-paie-backup";

/** Sauvegarde JSON de l'entreprise active (hors fichiers du coffre-fort). */
export const GET = api(async () => {
  const c = await requireCtx("company.manage");
  const id = c.company.id;
  const [employees, inputs, payslips, contracts, leaves, declarations] = await Promise.all([
    q("SELECT * FROM employees WHERE company_id=$1", [id]),
    q("SELECT employee_id, annee, mois, data FROM payroll_inputs WHERE company_id=$1", [id]),
    q("SELECT employee_id, annee, mois, numero, brut, net, cout, cnss, its, camu, patronal, data FROM payslips WHERE company_id=$1", [id]),
    q("SELECT * FROM contracts WHERE company_id=$1", [id]),
    q("SELECT * FROM leaves WHERE company_id=$1", [id]),
    q("SELECT type, annee, mois, statut, montant, date_depot, reference FROM declarations WHERE company_id=$1", [id]),
  ]);
  const { id: _i, logo: _l, created_at: _c, ...company } = c.company;
  await audit(id, c.user.id, "Sauvegarde JSON exportée");
  return json({ format: FORMAT, version: 1, exportedAt: new Date().toISOString(), company, employees, inputs, payslips, contracts, leaves, declarations });
});

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
const backupSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(1),
  confirm: z.literal(true),
  employees: z.array(z.object({ id: z.string() }).passthrough()).max(5000),
  inputs: z.array(z.object({ employee_id: z.string(), annee: z.number().int(), mois: z.number().int().min(1).max(12), data: z.record(z.string(), z.any()) })).default([]),
  payslips: z.array(z.object({
    employee_id: z.string(), annee: z.number().int(), mois: z.number().int().min(1).max(12), numero: z.string().max(40),
    brut: z.number(), net: z.number(), cout: z.number(), cnss: z.number(), its: z.number(), camu: z.number(), patronal: z.number(),
    data: z.object({ result: z.object({ lignes: z.array(z.any()) }).passthrough() }).passthrough(),
  })).default([]),
  contracts: z.array(z.object({
    employee_id: z.string(), type: z.enum(["CDI", "CDD", "STAGE"]), nature: z.string().max(20), categorie: z.string().max(20),
    date_debut: z.string(), date_fin: date, fin_essai: date, statut: z.string().max(20), notes: z.string().max(2000).default(""),
  }).passthrough()).default([]),
  leaves: z.array(z.object({
    employee_id: z.string(), type: z.string().max(20), date_debut: z.string(), date_fin: z.string(), jours: z.number(),
    statut: z.string().max(20), notes: z.string().max(2000).default(""),
  }).passthrough()).default([]),
});

/** Restauration : remplace les données de l'entreprise active après validation complète du fichier. */
export const POST = api(async (req: Request) => {
  const c = await requireCtx("company.manage");
  const d = backupSchema.parse(await body(req));
  const emps = d.employees.map((e) => ({ oldId: e.id, data: employeeSchema.parse(e) }));
  const map = new Map<string, string>();
  const id = c.company.id;
  await tx(async (t) => {
    await t.query("DELETE FROM employees WHERE company_id=$1", [id]);
    for (const e of emps) {
      const nid = uid();
      map.set(e.oldId, nid);
      await t.query(
        `INSERT INTO employees (id, company_id, ${EMPLOYEE_FIELDS.join(",")}) VALUES ($1,$2,${EMPLOYEE_FIELDS.map((_, i) => `$${i + 3}`).join(",")})`,
        [nid, id, ...EMPLOYEE_FIELDS.map((k) => (e.data as any)[k] ?? null)]);
    }
    for (const i of d.inputs) if (map.has(i.employee_id))
      await t.query("INSERT INTO payroll_inputs (company_id,employee_id,annee,mois,data) VALUES ($1,$2,$3,$4,$5)", [id, map.get(i.employee_id), i.annee, i.mois, JSON.stringify(i.data)]);
    for (const p of d.payslips) if (map.has(p.employee_id))
      await t.query(`INSERT INTO payslips (id,company_id,employee_id,annee,mois,numero,brut,net,cout,cnss,its,camu,patronal,data,created_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [uid(), id, map.get(p.employee_id), p.annee, p.mois, p.numero, p.brut, p.net, p.cout, p.cnss, p.its, p.camu, p.patronal, JSON.stringify(p.data), c.user.id]);
    for (const k of d.contracts) if (map.has(k.employee_id))
      await t.query(`INSERT INTO contracts (id,company_id,employee_id,type,nature,categorie,date_debut,date_fin,fin_essai,statut,notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [uid(), id, map.get(k.employee_id), k.type, k.nature, k.categorie, k.date_debut, k.date_fin ?? null, k.fin_essai ?? null, k.statut, k.notes]);
    for (const l of d.leaves) if (map.has(l.employee_id))
      await t.query(`INSERT INTO leaves (id,company_id,employee_id,type,date_debut,date_fin,jours,statut,notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [uid(), id, map.get(l.employee_id), l.type, l.date_debut, l.date_fin, l.jours, l.statut, l.notes]);
  });
  await audit(id, c.user.id, "Restauration d'une sauvegarde JSON", `${emps.length} employé(s)`);
  return json({ ok: true, employees: emps.length, payslips: d.payslips.length });
});
