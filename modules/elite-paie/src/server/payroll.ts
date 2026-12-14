import "server-only";
import { q, q1, tx, uid } from "./db";
import { companySettings } from "@/lib/company";
import { EMPTY_INPUTS, EmployeePay, MonthInputs, calculBulletin } from "@/lib/payroll/engine";
import { anneesService, tauxAnciennete } from "@/lib/payroll/params";
import { LeaveType, joursARetirer } from "@/lib/hr";

export function employeePay(e: any, bareme: [number, number][], ref: Date): EmployeePay & { anciennete: number } {
  const ans = anneesService(e.date_embauche, ref);
  return {
    salaireBase: e.salaire_base, sursalaire: e.sursalaire, primeRentabilite: e.prime_rentabilite,
    primeDiplome: e.prime_diplome, primeLogement: e.prime_logement, indemniteConges: e.indemnite_conges,
    autresGains: e.autres_gains, indemTransport: e.indem_transport, indemRepresentation: e.indem_representation,
    marie: e.situation === "marie", enfants: e.enfants, tauxAnciennete: tauxAnciennete(ans, bareme), anciennete: ans,
    baseAnciennete: Number(e.base_anciennete) || 0,
  };
}

export const finDeMois = (annee: number, mois: number) => new Date(annee, mois, 0);

/** Jours de congé (sans solde / maternité) validés à retirer des jours présents. */
export async function joursCongesARetirer(companyId: string, employeeId: string, annee: number, mois: number) {
  const rows = await q<any>(
    "SELECT type, date_debut, date_fin FROM leaves WHERE company_id=$1 AND employee_id=$2 AND statut='valide'",
    [companyId, employeeId]);
  return rows.reduce((s, l) => s + joursARetirer(l.type as LeaveType, l.date_debut, l.date_fin, annee, mois), 0);
}

/** Saisie du mois : saisie enregistrée, sinon valeurs par défaut (26 j – congés non payés). */
export async function inputsFor(company: any, employeeId: string, annee: number, mois: number) {
  const S = companySettings(company);
  const saved = await q1<any>(
    "SELECT data FROM payroll_inputs WHERE company_id=$1 AND employee_id=$2 AND annee=$3 AND mois=$4",
    [company.id, employeeId, annee, mois]);
  const conges = await joursCongesARetirer(company.id, employeeId, annee, mois);
  const def = EMPTY_INPUTS(S.params.joursMois);
  def.joursPresents = Math.max(0, S.params.joursMois - conges);
  return { inputs: { ...def, ...(saved?.data || {}) } as MonthInputs, saved: !!saved, joursConges: conges };
}

export function computeFor(company: any, emp: any, inputs: Partial<MonthInputs>, annee: number, mois: number) {
  const S = companySettings(company);
  const pay = employeePay(emp, S.baremeAnciennete, finDeMois(annee, mois));
  const result = calculBulletin(pay, inputs, S.params, S.rubriques);
  return { pay, result };
}

const EMP_SNAPSHOT = [
  "id", "matricule", "nom", "prenom", "poste", "departement", "personnel", "type_contrat", "date_embauche",
  "situation", "enfants", "banque", "rib", "numero_cnss", "salaire_base",
];

/** Calcule et enregistre (ou remplace) le bulletin d'un employé pour la période. */
export async function generatePayslip(company: any, emp: any, annee: number, mois: number, userId: string, inputsOverride?: Partial<MonthInputs>) {
  const { inputs } = inputsOverride ? { inputs: inputsOverride } : await inputsFor(company, emp.id, annee, mois);
  const { pay, result } = computeFor(company, emp, inputs, annee, mois);
  const employee: Record<string, unknown> = {};
  for (const k of EMP_SNAPSHOT) employee[k] = emp[k];
  employee.anciennete = pay.anciennete;
  employee.tauxAnciennete = pay.tauxAnciennete;
  const data = {
    employee,
    company: {
      raison_sociale: company.raison_sociale, rccm: company.rccm, niu: company.niu, adresse: company.adresse,
      ville: company.ville, telephone: company.telephone, email: company.email, convention: company.convention,
      mention_legale: company.mention_legale,
    },
    inputs,
    result,
  };
  return tx(async (t) => {
    const existing = (await t.query("SELECT id, numero FROM payslips WHERE company_id=$1 AND employee_id=$2 AND annee=$3 AND mois=$4",
      [company.id, emp.id, annee, mois])).rows[0];
    const vals = [result.brut, result.net, result.cout, result.cnss, result.its, result.camu, result.patronal, JSON.stringify(data)];
    if (existing) {
      await t.query(
        `UPDATE payslips SET brut=$2,net=$3,cout=$4,cnss=$5,its=$6,camu=$7,patronal=$8,data=$9,updated_at=now(),created_by=$10 WHERE id=$1`,
        [existing.id, ...vals, userId]);
      return { id: existing.id as string, numero: existing.numero as string, result };
    }
    const seq = (await t.query("UPDATE companies SET next_bulletin=next_bulletin+1 WHERE id=$1 RETURNING next_bulletin-1 AS n", [company.id])).rows[0].n;
    const numero = `${annee}${String(mois).padStart(2, "0")}-${String(seq).padStart(5, "0")}`;
    const id = uid();
    await t.query(
      `INSERT INTO payslips (id,company_id,employee_id,annee,mois,numero,brut,net,cout,cnss,its,camu,patronal,data,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [id, company.id, emp.id, annee, mois, numero, ...vals, userId]);
    return { id, numero, result };
  });
}
