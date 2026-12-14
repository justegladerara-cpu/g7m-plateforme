"use client";

import { useEffect, useState } from "react";
import { BookOpen, FileSpreadsheet, Printer, Save, RotateCcw, CheckCircle2, XCircle } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, Spinner, Tabs, useLoad, useUi } from "@/components/ui";
import { apiFetch, periodLabel } from "@/lib/client";
import { num } from "@/lib/company";
import { exportXlsx } from "@/lib/excel";
import { tablePdf } from "@/lib/pdf";
import { openPrint } from "@/lib/payslip-actions";
import { CompteKey, Comptes, DEFAULT_COMPTES } from "@/lib/ohada";

export default function Page() {
  return <RequirePerm perm="accounting.view"><Compta /></RequirePerm>;
}

function Compta() {
  const { annee, mois, can, me, refresh } = useApp();
  const { toast } = useUi();
  const [tab, setTab] = useState<"journal" | "detail" | "comptes">("journal");
  const { data, loading, error, reload } = useLoad(() => apiFetch(`/api/accounting?annee=${annee}&mois=${mois}`), [annee, mois]);
  const [comptes, setComptes] = useState<Comptes | null>(null);
  useEffect(() => { if (data) setComptes(data.comptes); }, [data]);
  const per = periodLabel(annee, mois);
  const rs = me.company.raison_sociale;

  const saveComptes = async (c: Comptes) => {
    try {
      await apiFetch("/api/company", { method: "PUT", body: { section: "comptes", data: c } });
      await refresh();
      toast("success", "Plan de comptes enregistré");
      reload();
    } catch (e: any) { toast("error", e.message); }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const head = ["Compte", "Libellé", "Débit", "Crédit"];
  const rows = data.journal.map((e: any) => [e.compte, e.libelle, e.debit || "", e.credit || ""]);
  const foot = ["", "TOTAUX", data.totaux.debit, data.totaux.credit];
  const detailRows = data.parBulletin.flatMap((b: any) => b.ecritures.map((e: any) => [`${String(mois).padStart(2, "0")}/${annee}`, b.numero, b.nom, e.compte, e.libelle, e.debit || "", e.credit || ""]));

  return (
    <>
      <PageHeader title="Comptabilisation OHADA" subtitle={`Journal des salaires — ${per} · plan SYSCOHADA révisé, comptes paramétrables.`}
        actions={<>
          <Button variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" />} disabled={!rows.length} onClick={() => exportXlsx(`journal-paie-${annee}-${String(mois).padStart(2, "0")}.xlsx`, [
            { name: "Journal centralisé", title: `${rs} — Journal de paie ${per}`, head, rows, foot },
            { name: "Détail par bulletin", head: ["Période", "N° bulletin", "Salarié", "Compte", "Libellé", "Débit", "Crédit"], rows: detailRows },
          ])}>Exporter Excel</Button>
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} disabled={!rows.length} onClick={() => openPrint(tablePdf({ title: "Journal de paie (OHADA)", subtitle: per, company: rs, head, body: rows, foot, landscape: false }))}>Imprimer / PDF</Button>
        </>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "journal", label: "Journal centralisé" }, { id: "detail", label: "Écritures par bulletin" }, { id: "comptes", label: "Paramétrage des comptes" }]} />

      {tab === "journal" && (
        <Card pad={false} title={per} actions={data.parBulletin.length > 0 && (data.totaux.equilibre
          ? <Badge tone="green"><CheckCircle2 className="h-3 w-3" /> Journal équilibré</Badge>
          : <Badge tone="red"><XCircle className="h-3 w-3" /> Déséquilibre</Badge>)}>
          {!rows.length ? <EmptyState icon={<BookOpen className="h-6 w-6" />} title="Aucune écriture" text="Générez les bulletins du mois pour produire les écritures de paie." /> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Compte</th><th>Libellé</th><th className="r">Débit</th><th className="r">Crédit</th></tr></thead>
                <tbody>{data.journal.map((e: any, i: number) => <tr key={i}><td className="font-mono">{e.compte}</td><td>{e.libelle}</td><td className="r">{e.debit ? num(e.debit) : ""}</td><td className="r">{e.credit ? num(e.credit) : ""}</td></tr>)}</tbody>
                <tfoot><tr><td /><td>TOTAUX</td><td className="r">{num(data.totaux.debit)}</td><td className="r">{num(data.totaux.credit)}</td></tr></tfoot>
              </table>
            </div>
          )}
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Les acomptes, avances et remboursements pharmacie sont soldés au crédit du compte {data.comptes.avances.compte}. Personnel non national : comptes {data.comptes.salaires_pe.compte} / {data.comptes.charges_pe.compte}. Écritures à valider par votre comptable.</p>
        </Card>
      )}

      {tab === "detail" && (
        <div className="space-y-4">
          {!data.parBulletin.length ? <Card><EmptyState title="Aucun bulletin" /></Card> : data.parBulletin.map((b: any) => (
            <Card key={b.id} pad={false} title={<span>{b.nom} <span className="font-normal text-slate-500">· {b.numero}</span> {b.personnel === "non_national" && <Badge tone="blue">PE</Badge>}</span>}>
              <table className="tbl">
                <thead><tr><th>Compte</th><th>Libellé</th><th className="r">Débit</th><th className="r">Crédit</th></tr></thead>
                <tbody>{b.ecritures.map((e: any, i: number) => <tr key={i}><td className="font-mono">{e.compte}</td><td>{e.libelle}</td><td className="r">{e.debit ? num(e.debit) : ""}</td><td className="r">{e.credit ? num(e.credit) : ""}</td></tr>)}</tbody>
              </table>
            </Card>
          ))}
        </div>
      )}

      {tab === "comptes" && comptes && (
        <Card pad={false} title="Plan de comptes de paie" actions={can("accounting.edit") && <>
          <Button size="sm" variant="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setComptes(JSON.parse(JSON.stringify(DEFAULT_COMPTES)))}>Valeurs par défaut</Button>
          <Button size="sm" icon={<Save className="h-3.5 w-3.5" />} onClick={() => saveComptes(comptes)}>Enregistrer</Button>
        </>}>
          <table className="tbl">
            <thead><tr><th>Usage</th><th style={{ width: 140 }}>Compte</th><th>Libellé</th></tr></thead>
            <tbody>
              {(Object.keys(DEFAULT_COMPTES) as CompteKey[]).map((k) => (
                <tr key={k}>
                  <td className="text-xs text-slate-500">{DEFAULT_COMPTES[k].libelle}</td>
                  <td><Input disabled={!can("accounting.edit")} value={comptes[k].compte} onChange={(e) => setComptes({ ...comptes, [k]: { ...comptes[k], compte: e.target.value } })} className="font-mono" /></td>
                  <td><Input disabled={!can("accounting.edit")} value={comptes[k].libelle} onChange={(e) => setComptes({ ...comptes, [k]: { ...comptes[k], libelle: e.target.value } })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
