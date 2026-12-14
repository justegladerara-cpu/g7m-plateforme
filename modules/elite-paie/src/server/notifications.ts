import "server-only";
import { q } from "./db";
import type { Ctx } from "./auth";
import { MOIS, echeanceDeclaration, joursRestants, toISO } from "@/lib/hr";
import { fcfa } from "@/lib/company";

export type Notif = {
  id: string;
  niveau: "urgent" | "attention" | "info";
  titre: string;
  texte: string;
  lien: string;
  date: string;
};

const jLabel = (j: number) => (j < 0 ? `en retard de ${-j} j` : j === 0 ? "aujourd'hui" : `J-${j}`);

/**
 * Alertes calculées à la volée pour l'entreprise active, selon les droits de l'utilisateur :
 * échéances CNSS et solidarité (le 15 du mois suivant), fins de CDD et de stage, fins de période d'essai,
 * pièces arrivant à expiration et demandes de congé en attente.
 */
export async function notificationsFor(c: Ctx): Promise<Notif[]> {
  const id = c.company.id;
  const out: Notif[] = [];
  const today = toISO(new Date());

  if (c.perms.includes("declarations.view")) {
    const months = await q<any>(
      `SELECT annee, mois, sum(cnss + (data->'result'->>'pension')::float + (data->'result'->>'pf')::float + (data->'result'->>'at')::float) AS cnss,
              sum(camu) AS camu FROM payslips WHERE company_id=$1 GROUP BY annee, mois ORDER BY annee DESC, mois DESC LIMIT 6`, [id]);
    const done = await q<any>("SELECT type, annee, mois FROM declarations WHERE company_id=$1 AND statut='depose'", [id]);
    for (const m of months) {
      const ech = echeanceDeclaration(m.annee, m.mois);
      const j = joursRestants(ech)!;
      if (j > 10) continue;
      const per = `${MOIS[m.mois - 1].toLowerCase()} ${m.annee}`;
      const items: [string, string, number][] = [["CNSS", "Bordereau CNSS", m.cnss], ["CAMU", "Contribution de solidarité", m.camu]];
      for (const [type, label, montant] of items) {
        if (!Math.round(montant) || done.some((d) => d.type === type && d.annee === m.annee && d.mois === m.mois)) continue;
        out.push({
          id: `decl-${type}-${m.annee}-${m.mois}`,
          niveau: j <= 3 ? "urgent" : "attention",
          titre: `${type === "CNSS" ? "CNSS" : "Solidarité"} : ${jLabel(j)}`,
          texte: `${label} de ${per} (${fcfa(montant)}) à déposer avant le ${ech.split("-").reverse().join("/")}.`,
          lien: `/declarations?tab=suivi`,
          date: ech,
        });
      }
    }
  }

  if (c.perms.includes("contracts.view")) {
    const ks = await q<any>(
      `SELECT k.id, k.type, k.date_fin, k.fin_essai, e.nom, e.prenom FROM contracts k JOIN employees e ON e.id=k.employee_id
       WHERE k.company_id=$1 AND k.statut='actif'`, [id]);
    for (const k of ks) {
      const qui = `${k.prenom} ${k.nom}`;
      if (k.date_fin && k.type !== "CDI") {
        const j = joursRestants(k.date_fin)!;
        if (j <= 30 && j >= -30)
          out.push({ id: `fin-${k.id}`, niveau: j <= 7 ? "urgent" : "attention", titre: `Fin de ${k.type === "STAGE" ? "stage" : "CDD"} : ${jLabel(j)}`,
            texte: `${qui} : contrat jusqu'au ${k.date_fin.split("-").reverse().join("/")}. Renouvellement ou sortie à décider.`, lien: "/contrats", date: k.date_fin });
      }
      if (k.fin_essai) {
        const j = joursRestants(k.fin_essai)!;
        if (j <= 15 && j >= 0)
          out.push({ id: `essai-${k.id}`, niveau: j <= 3 ? "urgent" : "attention", titre: `Fin de période d'essai : ${jLabel(j)}`,
            texte: `${qui} : essai jusqu'au ${k.fin_essai.split("-").reverse().join("/")}. Un renouvellement doit être notifié par écrit avant cette date.`, lien: "/contrats", date: k.fin_essai });
      }
    }
  }

  if (c.perms.includes("documents.view")) {
    const docs = await q<any>(
      `SELECT d.id, d.nom, d.date_expiration, e.nom AS enom, e.prenom FROM documents d JOIN employees e ON e.id=d.employee_id
       WHERE d.company_id=$1 AND d.date_expiration IS NOT NULL
         AND d.version = (SELECT max(version) FROM documents x WHERE x.company_id=d.company_id AND x.employee_id=d.employee_id AND x.type=d.type AND x.nom=d.nom)`, [id]);
    for (const d of docs) {
      const j = joursRestants(d.date_expiration)!;
      if (j > 30) continue;
      out.push({ id: `doc-${d.id}`, niveau: j <= 7 ? "urgent" : "attention", titre: j < 0 ? "Document expiré" : `Document à renouveler : ${jLabel(j)}`,
        texte: `${d.nom} de ${d.prenom} ${d.enom} : ${j < 0 ? "expiré le" : "expire le"} ${d.date_expiration.split("-").reverse().join("/")}.`, lien: "/documents", date: d.date_expiration });
    }
  }

  if (c.perms.includes("leaves.edit")) {
    const lv = await q<any>(
      `SELECT l.id, l.jours, l.date_debut, e.nom, e.prenom FROM leaves l JOIN employees e ON e.id=l.employee_id
       WHERE l.company_id=$1 AND l.statut='en_attente' ORDER BY l.date_debut`, [id]);
    for (const l of lv)
      out.push({ id: `conge-${l.id}`, niveau: l.date_debut <= today ? "attention" : "info", titre: "Demande de congé en attente",
        texte: `${l.prenom} ${l.nom} : ${l.jours} jour(s) à partir du ${l.date_debut.split("-").reverse().join("/")}.`, lien: "/conges", date: l.date_debut });
  }

  const rank = { urgent: 0, attention: 1, info: 2 };
  return out.sort((a, b) => rank[a.niveau] - rank[b.niveau] || a.date.localeCompare(b.date));
}
