import { api, json } from "@/server/api";
import { q } from "@/server/db";
import { requireCtx } from "@/server/auth";
import { parsePeriod } from "@/server/validators";
import { companySettings } from "@/lib/company";
import { Ecriture, centraliser, ecrituresBulletin } from "@/lib/ohada";

export const dynamic = "force-dynamic";

/** Journal de paie OHADA du mois : écritures par bulletin + journal centralisé. */
export const GET = api(async (req: Request) => {
  const c = await requireCtx(["accounting.view", "payroll.view"]);
  const { annee, mois } = parsePeriod(req.url);
  const S = companySettings(c.company);
  const slips = await q<any>(
    `SELECT p.id, p.numero, p.data, e.nom, e.prenom, e.matricule, e.personnel FROM payslips p JOIN employees e ON e.id=p.employee_id
     WHERE p.company_id=$1 AND p.annee=$2 AND p.mois=$3 ORDER BY e.nom`, [c.company.id, annee, mois]);
  const all: Ecriture[] = [];
  const parBulletin = slips.map((s) => {
    const e = ecrituresBulletin(s.data.result, s.personnel === "non_national", S.comptes, `${s.matricule} ${s.nom}`);
    all.push(...e);
    return { id: s.id, numero: s.numero, nom: `${s.prenom} ${s.nom}`, personnel: s.personnel, ecritures: e };
  });
  const journal = centraliser(all);
  const debit = journal.reduce((s, e) => s + e.debit, 0), credit = journal.reduce((s, e) => s + e.credit, 0);
  return json({ parBulletin, journal, totaux: { debit, credit, equilibre: Math.abs(debit - credit) < 0.5 }, comptes: S.comptes });
});
