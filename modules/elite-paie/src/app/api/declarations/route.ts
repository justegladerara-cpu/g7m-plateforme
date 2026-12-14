import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, uid } from "@/server/db";
import { HttpError, audit, requireCtx } from "@/server/auth";
import { parsePeriod } from "@/server/validators";
import { companySettings } from "@/lib/company";
import { echeanceDeclaration } from "@/lib/hr";

export const dynamic = "force-dynamic";

export const GET = api(async (req: Request) => {
  const c = await requireCtx("declarations.view");
  const { annee, mois } = parsePeriod(req.url);
  const id = c.company.id;
  const S = companySettings(c.company);
  const slips = await q<any>(
    `SELECT p.data, p.brut, e.matricule, e.nom, e.prenom, e.numero_cnss FROM payslips p JOIN employees e ON e.id=p.employee_id
     WHERE p.company_id=$1 AND p.annee=$2 AND p.mois=$3 ORDER BY e.nom, e.prenom`, [id, annee, mois]);
  const cnss = slips.map((s) => {
    const r = s.data.result;
    return {
      matricule: s.matricule, nom: `${s.nom} ${s.prenom}`.trim(), numero_cnss: s.numero_cnss, brut: r.brut,
      plafonne: Math.min(r.brut, S.params.plafondCnss), plafonnePF: Math.min(r.brut, S.params.plafondPF),
      salarie: r.cnss, pension: r.pension, pf: r.pf, at: r.at, patronal: r.pension + r.pf + r.at,
    };
  });
  const camu = slips
    .map((s) => {
      const r = s.data.result;
      const ligne = (code: string) => (r.lignes || []).find((l: any) => l.code === code)?.montant || 0;
      return { matricule: s.matricule, nom: `${s.nom} ${s.prenom}`.trim(), brut: r.brut, baseImposable: r.brut - r.cnss,
        assiette: Math.max(0, r.brut - r.cnss - S.params.seuilCamu), camu: r.camu, caisseSal: ligne("CAMC"), caissePat: ligne("PCAMC") };
    })
    .filter((r) => r.camu > 0 || r.caisseSal > 0 || r.caissePat > 0);
  const status = await q<any>("SELECT * FROM declarations WHERE company_id=$1 ORDER BY annee DESC, mois DESC, type", [id]);
  // Déclarations attendues : chaque mois ayant des bulletins (CNSS ; CAMU si montant > 0)
  const months = await q<any>(
    `SELECT annee, mois, sum(cnss + (data->'result'->>'pension')::float + (data->'result'->>'pf')::float + (data->'result'->>'at')::float) AS cnss,
            sum(camu) AS camu FROM payslips WHERE company_id=$1 GROUP BY annee, mois ORDER BY annee DESC, mois DESC`, [id]);
  const suivi: any[] = [];
  for (const m of months) {
    for (const type of ["CNSS", "CAMU"] as const) {
      const montant = Math.round(type === "CNSS" ? m.cnss : m.camu);
      if (!montant) continue;
      const st = status.find((s) => s.type === type && s.annee === m.annee && s.mois === m.mois);
      const echeance = echeanceDeclaration(m.annee, m.mois);
      suivi.push({ type, annee: m.annee, mois: m.mois, montant, echeance, statut: st?.statut || "a_deposer", date_depot: st?.date_depot || null, reference: st?.reference || "" });
    }
  }
  const totals = {
    cnss: cnss.reduce((s, r) => s + r.salarie + r.patronal, 0),
    camu: camu.reduce((s, r) => s + r.camu, 0),
    enAttente: suivi.filter((s) => s.statut !== "depose").length,
  };
  let das: any[] | null = null;
  if (S.dasActive) {
    const dasYear = Number(new URL(req.url).searchParams.get("dasAnnee") || annee);
    das = await q(
      `SELECT e.matricule, e.nom, e.prenom, e.numero_cnss, count(*)::int AS mois, sum(p.brut) AS brut, sum(p.cnss) AS cnss,
              sum(p.its) AS its, sum(p.camu) AS camu, sum(p.net) AS net, sum(p.patronal) AS patronal
       FROM payslips p JOIN employees e ON e.id=p.employee_id WHERE p.company_id=$1 AND p.annee=$2
       GROUP BY e.id, e.matricule, e.nom, e.prenom, e.numero_cnss ORDER BY e.nom`, [id, dasYear]);
  }
  return json({ cnss, camu, suivi, totals, das, dasActive: S.dasActive });
});

export const PUT = api(async (req: Request) => {
  const c = await requireCtx("declarations.edit");
  const d = z.object({
    type: z.enum(["CNSS", "CAMU", "DAS"]), annee: z.number().int(), mois: z.number().int().min(0).max(12),
    statut: z.enum(["a_deposer", "depose"]), montant: z.number().default(0),
    date_depot: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(), reference: z.string().max(100).default(""),
  }).parse(await body(req));
  if (d.statut === "depose" && !d.date_depot) throw new HttpError(400, "Indiquez la date de dépôt.");
  await q(
    `INSERT INTO declarations (id,company_id,type,annee,mois,statut,montant,date_depot,reference) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (company_id,type,annee,mois) DO UPDATE SET statut=EXCLUDED.statut, montant=EXCLUDED.montant,
       date_depot=EXCLUDED.date_depot, reference=EXCLUDED.reference, updated_at=now()`,
    [uid(), c.company.id, d.type, d.annee, d.mois, d.statut, d.montant, d.statut === "depose" ? d.date_depot : null, d.reference]);
  await audit(c.company.id, c.user.id, `Déclaration ${d.type} ${d.statut === "depose" ? "marquée déposée" : "remise à déposer"}`,
    `${String(d.mois).padStart(2, "0")}/${d.annee}`);
  return json({ ok: true });
});
