import { api, json } from "@/server/api";
import { q } from "@/server/db";
import { requireCtx } from "@/server/auth";
import { parsePeriod } from "@/server/validators";
import { alerteContrat, alerteDocument, joursRestants, statutContrat } from "@/lib/hr";

export const dynamic = "force-dynamic";

export const GET = api(async (req: Request) => {
  const c = await requireCtx("dashboard.view");
  const { annee, mois } = parsePeriod(req.url);
  const id = c.company.id;
  const pm = mois === 1 ? 12 : mois - 1, pa = mois === 1 ? annee - 1 : annee;
  const agg = `SELECT count(*)::int AS n, coalesce(sum(brut),0) AS brut, coalesce(sum(net),0) AS net, coalesce(sum(cout),0) AS cout,
               coalesce(sum(cnss),0) AS cnss, coalesce(sum(its),0) AS its, coalesce(sum(patronal),0) AS patronal
               FROM payslips WHERE company_id=$1 AND annee=$2 AND mois=$3`;
  const [cur] = await q<any>(agg, [id, annee, mois]);
  const [prev] = await q<any>(agg, [id, pa, pm]);
  const [eff] = await q<any>(
    `SELECT count(*) FILTER (WHERE statut='actif')::int AS actifs, count(*)::int AS total,
            count(*) FILTER (WHERE statut='actif' AND personnel='non_national')::int AS expatries FROM employees WHERE company_id=$1`, [id]);
  const series = await q<any>(
    `SELECT annee, mois, sum(brut) AS brut, sum(net) AS net, sum(cout) AS cout, count(*)::int AS n FROM payslips
     WHERE company_id=$1 AND (annee*12+mois) BETWEEN ($2*12+$3-11) AND ($2*12+$3) GROUP BY annee, mois ORDER BY annee, mois`, [id, annee, mois]);
  const recent = await q(
    `SELECT p.id, p.annee, p.mois, p.brut, p.net, p.cout, e.nom, e.prenom FROM payslips p JOIN employees e ON e.id=p.employee_id
     WHERE p.company_id=$1 ORDER BY p.updated_at DESC LIMIT 8`, [id]);
  const depts = await q(
    `SELECT coalesce(nullif(e.departement,''),'Non renseigné') AS departement, count(*)::int AS n, sum(p.brut) AS brut
     FROM payslips p JOIN employees e ON e.id=p.employee_id WHERE p.company_id=$1 AND p.annee=$2 AND p.mois=$3
     GROUP BY 1 ORDER BY brut DESC`, [id, annee, mois]);
  const activity = await q(
    `SELECT a.action, a.detail, a.created_at, u.name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id
     WHERE a.company_id=$1 ORDER BY a.created_at DESC LIMIT 10`, [id]);

  const alerts: { niveau: string; texte: string; lien: string }[] = [];
  const now = new Date();
  for (const k of await q<any>(
    `SELECT k.type, k.date_fin, k.statut, e.nom, e.prenom FROM contracts k JOIN employees e ON e.id=k.employee_id
     WHERE k.company_id=$1 AND k.date_fin IS NOT NULL AND k.statut<>'resilie'`, [id])) {
    if (statutContrat(k) !== "actif") continue;
    const a = alerteContrat(k.date_fin, now);
    if (a === "proche" || a === "urgent")
      alerts.push({ niveau: a, texte: `${k.type === "STAGE" ? "Stage" : k.type} de ${k.prenom} ${k.nom} expire dans ${joursRestants(k.date_fin, now)} j`, lien: "/contrats" });
  }
  for (const d of await q<any>(
    `SELECT nom, date_expiration, enom, prenom FROM (
       SELECT d.nom, d.date_expiration, e.nom AS enom, e.prenom,
              ROW_NUMBER() OVER (PARTITION BY d.employee_id, d.type ORDER BY d.version DESC) AS rn
       FROM documents d JOIN employees e ON e.id=d.employee_id WHERE d.company_id=$1 AND d.date_expiration IS NOT NULL
     ) x WHERE rn = 1`, [id])) {
    const a = alerteDocument(d.date_expiration, now);
    if (a !== "ok") {
      const j = joursRestants(d.date_expiration, now)!;
      alerts.push({ niveau: a === "attention" ? "proche" : a, texte: `Document « ${d.nom} » (${d.prenom} ${d.enom}) ${j < 0 ? "expiré" : `expire dans ${j} j`}`, lien: "/documents" });
    }
  }
  const [lv] = await q<any>("SELECT count(*)::int AS n FROM leaves WHERE company_id=$1 AND statut='en_attente'", [id]);
  if (lv.n) alerts.push({ niveau: "info", texte: `${lv.n} demande(s) de congé en attente de validation`, lien: "/conges" });
  // Échéance CNSS du mois précédent (avant le 15)
  const [decl] = await q<any>("SELECT statut FROM declarations WHERE company_id=$1 AND type='CNSS' AND annee=$2 AND mois=$3", [id, pa, pm]);
  if (prev.n && decl?.statut !== "depose")
    alerts.push({ niveau: now.getDate() > 10 ? "urgent" : "proche", texte: `Déclaration CNSS de ${String(pm).padStart(2, "0")}/${pa} à déposer avant le 15/${String(mois).padStart(2, "0")}/${annee}`, lien: "/declarations" });
  if (eff.actifs > cur.n)
    alerts.push({ niveau: "info", texte: `${eff.actifs - cur.n} employé(s) actif(s) sans bulletin pour ${String(mois).padStart(2, "0")}/${annee}`, lien: "/bulletins" });

  // Suivi de clôture de la période (lecture seule)
  const [saisies] = await q<any>(
    `SELECT count(*)::int AS n FROM payroll_inputs i JOIN employees e ON e.id=i.employee_id
     WHERE i.company_id=$1 AND i.annee=$2 AND i.mois=$3 AND e.statut='actif'`, [id, annee, mois]);
  const declMois = await q<any>("SELECT type, statut, date_depot FROM declarations WHERE company_id=$1 AND annee=$2 AND mois=$3", [id, annee, mois]);
  const contrats = await q<any>(
    "SELECT type_contrat AS type, count(*)::int AS n FROM employees WHERE company_id=$1 AND statut='actif' GROUP BY 1 ORDER BY 2 DESC", [id]);
  const cloture = { saisies: saisies.n, declarations: declMois, contrats };

  return json({ current: cur, previous: prev, effectif: eff, series, recent, depts, activity, alerts, cloture });
});
