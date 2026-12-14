"use client";

import { useEffect, useState } from "react";
import { Landmark, HeartPulse, Clock, FileSpreadsheet, Printer, CheckCircle2, RotateCcw } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Spinner, StatCard, StatGrid, Status, Tabs, Toggle, useLoad, useUi } from "@/components/ui";
import { apiFetch, fmtDate, periodLabel } from "@/lib/client";
import { fcfa, num, companySettings } from "@/lib/company";
import { exportXlsx } from "@/lib/excel";
import { tablePdf } from "@/lib/pdf";
import { openPrint } from "@/lib/payslip-actions";
import { pct } from "@/lib/payroll/params";
import { toISO } from "@/lib/hr";

export default function Page() {
  return <RequirePerm perm="declarations.view"><Declarations /></RequirePerm>;
}

const NOTE = "Document de préparation à vérifier — ce n'est pas l'imprimé officiel. Le dépôt reste à faire par vos soins.";

function Declarations() {
  const { annee, mois, can, me, refresh } = useApp();
  const { toast } = useUi();
  const [tab, setTab] = useState<"cnss" | "camu" | "suivi" | "das">("cnss");
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "suivi" || t === "camu" || t === "das") setTab(t);
  }, []);
  const [dasAnnee, setDasAnnee] = useState(annee);
  const { data, loading, error, reload } = useLoad(() => apiFetch(`/api/declarations?annee=${annee}&mois=${mois}&dasAnnee=${dasAnnee}`), [annee, mois, dasAnnee]);
  const [depot, setDepot] = useState<any>(null);
  const S = companySettings(me.company);
  const P = S.params;
  const rs = me.company.raison_sociale;
  const per = periodLabel(annee, mois);
  const echeance = new Date(annee, mois, 15);

  const setStatut = async (b: any) => {
    try {
      await apiFetch("/api/declarations", { method: "PUT", body: b });
      toast("success", b.statut === "depose" ? "Déclaration marquée comme déposée" : "Statut remis à « À déposer »");
      setDepot(null);
      reload();
    } catch (e: any) { toast("error", e.message); }
  };
  const toggleDas = async (v: boolean) => {
    try { await apiFetch("/api/company", { method: "PUT", body: { section: "das", data: v } }); await refresh(); reload(); toast("success", v ? "DAS annuelle activée" : "DAS annuelle désactivée"); }
    catch (e: any) { toast("error", e.message); }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;

  const cnssHead = ["Matricule", "Nom", "N° CNSS", "Brut", `Salaire plafonné (${num(P.plafondCnss)})`, `CNSS salarié ${pct(P.cnssSal)}`, `Retraite patronale ${pct(P.cnssPension)}`, `Prest. familiales ${pct(P.pf)}`, `Accidents du travail ${pct(P.at)}`, "Total charges patronales", "Total à reverser"];
  const cnssRows = data.cnss.map((r: any) => [r.matricule, r.nom, r.numero_cnss || "", r.brut, r.plafonne, r.salarie, r.pension, r.pf, r.at, r.patronal, r.salarie + r.patronal]);
  const sumCol = (rows: any[][], from: number) => rows.reduce((t, r) => t.map((v: any, i: number) => (i < from ? v : v + r[i])), rows[0]?.map((_: any, i: number) => (i < from ? (i === 1 ? "TOTAUX" : "") : 0)) || []);
  const cnssTot = sumCol(cnssRows, 3);
  const caisse = !!P.camuCaisse || data.camu.some((r: any) => r.caisseSal || r.caissePat);
  const camuHead = ["Matricule", "Nom", "Brut", "Base (brut – CNSS)", `Assiette (au-delà de ${num(P.seuilCamu)})`, `Solidarité ${pct(P.camuSolidarite)}`,
    ...(caisse ? [`Caisse salarié ${pct(P.camuCaisseSal)}`, `Caisse employeur ${pct(P.camuCaissePat)}`] : [])];
  const camuRows = data.camu.map((r: any) => [r.matricule, r.nom, r.brut, r.baseImposable, r.assiette, r.camu, ...(caisse ? [r.caisseSal || 0, r.caissePat || 0] : [])]);
  const camuTot = sumCol(camuRows, 2);
  const stCnss = data.suivi.find((s: any) => s.type === "CNSS" && s.annee === annee && s.mois === mois);
  const stCamu = data.suivi.find((s: any) => s.type === "CAMU" && s.annee === annee && s.mois === mois);

  const StatutBox = ({ s, type }: { s: any; type: string }) => !s ? null : (
    <div className="flex flex-wrap items-center gap-3 border-t border-[var(--line-soft)] bg-[#fbfcfd] px-4 py-3 text-sm sm:px-5">
      <span className="text-slate-500">Statut :</span>
      {s.statut === "depose" ? <Status tone="green">Déposé le {fmtDate(s.date_depot)}{s.reference && ` · réf. ${s.reference}`}</Status> : <Status tone="orange">À déposer avant le {fmtDate(s.echeance)}</Status>}
      {can("declarations.edit") && (s.statut === "depose"
        ? <Button size="sm" variant="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setStatut({ type, annee: s.annee, mois: s.mois, statut: "a_deposer", montant: s.montant })}>Annuler le dépôt</Button>
        : <Button size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => setDepot({ type, annee: s.annee, mois: s.mois, montant: s.montant, statut: "depose", date_depot: toISO(new Date()), reference: "" })}>Marquer « Déposé »</Button>)}
    </div>
  );

  return (
    <>
      <PageHeader title="Déclarations" subtitle={<>Bordereaux CNSS, CAMU et DAS de préparation · {per} · échéance CNSS avant le <span className="font-medium text-slate-700">{echeance.toLocaleDateString("fr-FR")}</span></>}
        actions={<Toggle checked={data.dasActive} disabled={!can("company.manage")} onChange={toggleDas} label="DAS annuelle" />} />
      <StatGrid cols={3} className="mb-6">
        <StatCard label="CNSS à reverser" term="cnss" value={<>{num(data.totals.cnss)}<span className="cur">FCFA</span></>} sub="parts salariale et patronale du mois" />
        <StatCard label="CAMU du mois" term="camu" value={<>{num(data.totals.camu)}<span className="cur">FCFA</span></>} sub="contribution de solidarité" />
        <StatCard label="Déclarations à déposer" value={data.totals.enAttente} sub={data.totals.enAttente ? "toutes périodes confondues" : "tout est déposé"} href={data.totals.enAttente ? "/declarations?tab=suivi" : undefined} />
      </StatGrid>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: "cnss", label: `Bordereau CNSS` }, { id: "camu", label: "Bordereau CAMU" }, { id: "suivi", label: "Suivi des déclarations" },
        ...(data.dasActive ? [{ id: "das" as const, label: "DAS annuelle" }] : []),
      ]} />

      {tab === "cnss" && (
        <Card pad={false} title={`Bordereau CNSS — ${per}`} actions={<>
          <Button size="sm" variant="secondary" icon={<FileSpreadsheet className="h-3.5 w-3.5" />} disabled={!cnssRows.length} onClick={() => exportXlsx(`bordereau-cnss-${annee}-${String(mois).padStart(2, "0")}.xlsx`, [{ name: "CNSS", title: `${rs} — Bordereau CNSS ${per} — ${NOTE}`, head: cnssHead, rows: cnssRows, foot: cnssTot }])}>Exporter XLSX</Button>
          <Button size="sm" variant="secondary" icon={<Printer className="h-3.5 w-3.5" />} disabled={!cnssRows.length} onClick={() => openPrint(tablePdf({ title: "Bordereau CNSS", subtitle: per, company: rs, head: cnssHead, body: cnssRows, foot: cnssTot, note: NOTE, numericFrom: 3 }))}>Imprimer / PDF</Button>
        </>}>
          {!cnssRows.length ? <EmptyState title="Aucun bulletin pour ce mois" text="Générez les bulletins du mois : le bordereau se remplit automatiquement." /> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr>{cnssHead.map((h, i) => <th key={h} className={i >= 3 ? "r" : ""}>{h}</th>)}</tr></thead>
                <tbody>{cnssRows.map((r: any[], i: number) => <tr key={i}>{r.map((v, j) => <td key={j} className={j >= 3 ? "r" : ""}>{j >= 3 ? num(v) : v}</td>)}</tr>)}</tbody>
                <tfoot><tr>{cnssTot.map((v: any, j: number) => <td key={j} className={j >= 3 ? "r" : ""}>{j >= 3 ? num(v) : v}</td>)}</tr></tfoot>
              </table>
            </div>
          )}
          <StatutBox s={stCnss} type="CNSS" />
          <p className="border-t border-[var(--line-soft)] px-4 py-3 text-xs leading-relaxed text-slate-500 sm:px-5">{NOTE} Prestations familiales et accidents du travail sont calculés sur le salaire plafonné à {num(P.plafondPF)} FCFA.</p>
        </Card>
      )}

      {tab === "camu" && (
        <Card pad={false} title={`Bordereau CAMU — ${per}`} actions={<>
          <Button size="sm" variant="secondary" icon={<FileSpreadsheet className="h-3.5 w-3.5" />} disabled={!camuRows.length} onClick={() => exportXlsx(`bordereau-camu-${annee}-${String(mois).padStart(2, "0")}.xlsx`, [{ name: "CAMU", title: `${rs} — Bordereau CAMU ${per} — ${NOTE}`, head: camuHead, rows: camuRows, foot: camuTot }])}>Exporter XLSX</Button>
          <Button size="sm" variant="secondary" icon={<Printer className="h-3.5 w-3.5" />} disabled={!camuRows.length} onClick={() => openPrint(tablePdf({ title: "Bordereau CAMU", subtitle: per, company: rs, head: camuHead, body: camuRows, foot: camuTot, note: NOTE }))}>Imprimer / PDF</Button>
        </>}>
          {!camuRows.length ? <EmptyState title="Aucun salarié concerné" text={`La contribution ne s'applique qu'au-delà de ${num(P.seuilCamu)} FCFA (après CNSS salariale).`} /> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr>{camuHead.map((h, i) => <th key={h} className={i >= 2 ? "r" : ""}>{h}</th>)}</tr></thead>
                <tbody>{camuRows.map((r: any[], i: number) => <tr key={i}>{r.map((v, j) => <td key={j} className={j >= 2 ? "r" : ""}>{j >= 2 ? num(v) : v}</td>)}</tr>)}</tbody>
                <tfoot><tr>{camuTot.map((v: any, j: number) => <td key={j} className={j >= 2 ? "r" : ""}>{j >= 2 ? num(v) : v}</td>)}</tr></tfoot>
              </table>
            </div>
          )}
          <StatutBox s={stCamu} type="CAMU" />
        </Card>
      )}

      {tab === "suivi" && (
        <Card pad={false} title="Suivi des déclarations">
          {!data.suivi.length ? <EmptyState title="Aucune déclaration" text="Les déclarations apparaissent dès que des bulletins sont générés." /> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Type</th><th>Période</th><th className="r">Montant</th><th>Échéance</th><th>Statut</th><th>Référence</th>{can("declarations.edit") && <th />}</tr></thead>
                <tbody>
                  {data.suivi.map((s: any) => {
                    const late = s.statut !== "depose" && new Date(s.echeance) < new Date();
                    return (
                      <tr key={`${s.type}-${s.annee}-${s.mois}`}>
                        <td className="font-medium text-ink-900">{s.type}</td><td className="whitespace-nowrap">{periodLabel(s.annee, s.mois)}</td><td className="r">{num(s.montant)}</td>
                        <td className={late ? "num font-medium text-red-600" : "num"}>{fmtDate(s.echeance)}</td>
                        <td>{s.statut === "depose" ? <Status tone="green">Déposé le {fmtDate(s.date_depot)}</Status> : late ? <Status tone="red">En retard</Status> : <Status tone="orange">À déposer</Status>}</td>
                        <td className="text-xs">{s.reference}</td>
                        {can("declarations.edit") && <td className="text-right">{s.statut === "depose"
                          ? <Button size="sm" variant="ghost" onClick={() => setStatut({ type: s.type, annee: s.annee, mois: s.mois, statut: "a_deposer", montant: s.montant })}>Annuler</Button>
                          : <Button size="sm" variant="secondary" onClick={() => setDepot({ type: s.type, annee: s.annee, mois: s.mois, montant: s.montant, statut: "depose", date_depot: toISO(new Date()), reference: "" })}>Marquer déposé</Button>}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "das" && data.das && (() => {
        const head = ["Matricule", "Nom", "N° CNSS", "Mois payés", "Brut annuel", "CNSS salariale", "ITS", "CAMU", "Net annuel", "Charges patronales"];
        const rows = data.das.map((r: any) => [r.matricule, `${r.nom} ${r.prenom}`, r.numero_cnss || "", r.mois, r.brut, r.cnss, r.its, r.camu, r.net, r.patronal]);
        const tot = sumCol(rows, 4);
        return (
          <Card pad={false} title={`Déclaration annuelle des salaires — ${dasAnnee}`} actions={<>
            <Select value={dasAnnee} onChange={(e) => setDasAnnee(Number(e.target.value))} className="w-28">{[0, 1, 2, 3].map((i) => <option key={i}>{new Date().getFullYear() - i}</option>)}</Select>
            <Button size="sm" variant="secondary" icon={<FileSpreadsheet className="h-3.5 w-3.5" />} disabled={!rows.length} onClick={() => exportXlsx(`das-${dasAnnee}.xlsx`, [{ name: `DAS ${dasAnnee}`, title: `${rs} — DAS ${dasAnnee} — ${NOTE}`, head, rows, foot: tot }])}>Exporter Excel</Button>
            <Button size="sm" variant="secondary" icon={<Printer className="h-3.5 w-3.5" />} disabled={!rows.length} onClick={() => openPrint(tablePdf({ title: `Déclaration annuelle des salaires ${dasAnnee}`, company: rs, head, body: rows, foot: tot, note: NOTE, numericFrom: 3 }))}>Imprimer / PDF</Button>
          </>}>
            {!rows.length ? <EmptyState title="Aucun bulletin sur l'année" /> : (
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead><tr>{head.map((h, i) => <th key={h} className={i >= 3 ? "r" : ""}>{h}</th>)}</tr></thead>
                  <tbody>{rows.map((r: any[], i: number) => <tr key={i}>{r.map((v, j) => <td key={j} className={j >= 3 ? "r" : ""}>{j >= 4 ? num(v) : v}</td>)}</tr>)}</tbody>
                  <tfoot><tr>{tot.map((v: any, j: number) => <td key={j} className={j >= 3 ? "r" : ""}>{j >= 4 ? num(v) : v}</td>)}</tr></tfoot>
                </table>
              </div>
            )}
            <p className="border-t border-[var(--line-soft)] px-4 py-3 text-xs leading-relaxed text-slate-500 sm:px-5">Récapitulatif préparatoire pour le dépôt auprès de la DGI. {NOTE}</p>
          </Card>
        );
      })()}

      <Modal open={!!depot} onClose={() => setDepot(null)} title={`Déclaration ${depot?.type} déposée`} size="sm"
        footer={<><Button variant="secondary" onClick={() => setDepot(null)}>Annuler</Button><Button onClick={() => setStatut(depot)}>Confirmer</Button></>}>
        {depot && <div className="space-y-4">
          <p className="text-sm text-slate-600">{periodLabel(depot.annee, depot.mois)} · {fcfa(depot.montant)}</p>
          <Field label="Date de dépôt" required><Input type="date" value={depot.date_depot} onChange={(e) => setDepot({ ...depot, date_depot: e.target.value })} /></Field>
          <Field label="Référence / quittance"><Input value={depot.reference} onChange={(e) => setDepot({ ...depot, reference: e.target.value })} /></Field>
        </div>}
      </Modal>
    </>
  );
}
