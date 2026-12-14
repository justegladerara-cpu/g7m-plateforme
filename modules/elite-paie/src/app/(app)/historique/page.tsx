"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { FileSpreadsheet, Printer, Eye, History as HistoryIcon, FileDown, User } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Button, Card, Dl, Drawer, EmptyState, FilterChip, PageHeader, SearchInput, Spinner, StatCard, StatGrid, Term, Toolbar, useLoad, useUi, cx } from "@/components/ui";
import { apiFetch, periodLabel } from "@/lib/client";
import { num } from "@/lib/company";
import { exportXlsx } from "@/lib/excel";
import { MOIS } from "@/lib/hr";
import { tablePdf } from "@/lib/pdf";
import { monthPdf, openPrint } from "@/lib/payslip-actions";
import type { Modele } from "@/lib/permissions";

export default function Page() {
  return <RequirePerm perm="history.view"><Historique /></RequirePerm>;
}

const RECAP_HEAD = ["Matricule", "Nom et prénom", "Brut", "CNSS salariale", "ITS", "Autres retenues", "Net à payer", "Charges patronales", "Coût employeur"];

function recapRows(list: any[]) {
  const rows = list.map((p) => {
    const autres = p.data.result.totalRetenues - p.cnss - p.its;
    return [p.matricule, `${p.nom} ${p.prenom}`, p.brut, p.cnss, p.its, autres, p.net, p.patronal, p.cout];
  });
  const tot = rows.reduce((t, r) => t.map((v, i) => (i < 2 ? v : (v as number) + (r[i] as number))), ["", "TOTAUX", 0, 0, 0, 0, 0, 0, 0] as any[]);
  return { rows, tot };
}

function Historique() {
  const { me, can } = useApp();
  const { toast } = useUi();
  const [annee, setAnnee] = useState("");
  const [mois, setMois] = useState("");
  const [emp, setEmp] = useState("");
  const [qs, setQs] = useState("");
  const [detail, setDetail] = useState<string | null>(null);
  // Lien direct depuis une fiche salarié : ?emp=<id>
  useEffect(() => { const e = new URLSearchParams(window.location.search).get("emp"); if (e) setEmp(e); }, []);
  const emps = useLoad(() => apiFetch("/api/employees"), []);
  const { data, loading, error } = useLoad(() => {
    const p = new URLSearchParams({ full: "1" });
    if (annee) p.set("annee", annee);
    if (mois) p.set("mois", mois);
    if (emp) p.set("employeeId", emp);
    return apiFetch(`/api/payslips?${p}`);
  }, [annee, mois, emp]);

  const groups = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const p of data?.payslips || []) {
      const k = `${p.annee}-${String(p.mois).padStart(2, "0")}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(p);
    }
    return [...m.entries()];
  }, [data]);
  const years = [...new Set([new Date().getFullYear(), ...(data?.payslips || []).map((p: any) => p.annee)])].sort((a, b) => b - a);

  const recapXlsx = (a: number, mo: number, list: any[]) => {
    const { rows, tot } = recapRows(list);
    exportXlsx(`etat-recapitulatif-${a}-${String(mo).padStart(2, "0")}.xlsx`, [{
      name: "État récapitulatif", title: `${me.company.raison_sociale} — État récapitulatif des salaires — ${periodLabel(a, mo)} (document de contrôle)`,
      head: RECAP_HEAD, rows, foot: tot,
    }]);
  };
  const recapPdf = (a: number, mo: number, list: any[]) => {
    const { rows, tot } = recapRows(list);
    openPrint(tablePdf({ title: "État récapitulatif des salaires", subtitle: periodLabel(a, mo), company: me.company.raison_sociale, head: RECAP_HEAD, body: rows, foot: tot, note: "Document de contrôle établi à partir des bulletins enregistrés — ce n'est pas un imprimé officiel." }));
  };
  const allPdf = async (a: number, mo: number) => {
    try { (await monthPdf(a, mo, me.company.logo, me.company.modele as Modele)).save(`bulletins-${a}-${String(mo).padStart(2, "0")}.pdf`); }
    catch (e: any) { toast("error", e.message); }
  };
  const exportAll = () => {
    const s = qs.trim().toLowerCase();
    const list = (data?.payslips || []).filter((p: any) => !s || `${p.nom} ${p.prenom} ${p.matricule} ${p.numero}`.toLowerCase().includes(s));
    exportXlsx("historique-bulletins.xlsx", [{
      name: "Historique",
      head: ["Période", "N° bulletin", "Matricule", "Nom et prénom", "Brut", "CNSS", "ITS", "CAMU", "Net à payer", "Charges patronales", "Coût employeur"],
      rows: list.map((p: any) => [`${String(p.mois).padStart(2, "0")}/${p.annee}`, p.numero, p.matricule, `${p.nom} ${p.prenom}`, p.brut, p.cnss, p.its, p.camu, p.net, p.patronal, p.cout]),
    }]);
  };

  const s = qs.trim().toLowerCase();
  const shown = (data?.payslips || []).filter((p: any) => !s || `${p.nom} ${p.prenom} ${p.matricule} ${p.numero}`.toLowerCase().includes(s));
  const shownGroups = groups.map(([k, list]) => [k, list.filter((p) => shown.includes(p))] as [string, any[]]).filter(([, l]) => l.length);
  const tot = (f: string) => shown.reduce((x: number, p: any) => x + (+p[f] || 0), 0);
  const filtres = [annee, mois, emp, qs].filter(Boolean).length;
  const sel = detail ? shown.find((p: any) => p.id === detail) : null;

  return (
    <>
      <PageHeader title="Registre des bulletins" subtitle="Tous les bulletins enregistrés, par période. Les totaux suivent les filtres."
        actions={<Button variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" />} disabled={!shown.length} onClick={exportAll}>Exporter ({shown.length})</Button>} />

      <StatGrid className="mb-6">
        <StatCard label="Bulletins" value={num(shown.length)} sub={`${shownGroups.length} période(s)`} />
        <StatCard label="Brut cumulé" term="brut" value={<>{num(tot("brut"))}<span className="cur">FCFA</span></>} />
        <StatCard label="Nets versés" term="net" value={<>{num(tot("net"))}<span className="cur">FCFA</span></>} />
        <StatCard label="Coût employeur" term="cout" value={<>{num(tot("cout"))}<span className="cur">FCFA</span></>} sub={<>dont charges patronales <span className="num font-medium text-slate-700">{num(tot("patronal"))}</span></>} />
      </StatGrid>

      <Card pad={false}>
        <Toolbar>
          <SearchInput value={qs} onChange={setQs} placeholder="Salarié, matricule, n° de bulletin…" className="w-full sm:w-72" />
          <FilterChip label="Année" value={annee} onChange={setAnnee} options={years.map((y) => ({ value: String(y), label: String(y) }))} allLabel="Toutes" />
          <FilterChip label="Mois" value={mois} onChange={setMois} options={MOIS.map((m, i) => ({ value: String(i + 1), label: m }))} />
          <FilterChip label="Salarié" value={emp} onChange={setEmp} options={(emps.data?.employees || []).map((e: any) => ({ value: e.id, label: `${e.nom} ${e.prenom}` }))} />
          {filtres > 0 && <button onClick={() => { setAnnee(""); setMois(""); setEmp(""); setQs(""); }} className="min-h-11 px-2 text-[13px] font-medium text-brand-700 hover:underline sm:min-h-8 cursor-pointer">Effacer les filtres</button>}
        </Toolbar>
        {loading && !data ? <div className="p-5"><Spinner compact /></div> : error ? <div className="p-5"><Alert tone="error">{error}</Alert></div> : !shownGroups.length ? (
          <EmptyState icon={<HistoryIcon />} title="Aucun bulletin" text={filtres ? "Aucun bulletin ne correspond à ces filtres." : "Les bulletins générés apparaîtront ici, classés par période."} />
        ) : (
          <div className="scroll-thin max-h-[72vh] overflow-auto">
            <table className="tbl">
              <thead><tr>
                <th>N°</th><th>Salarié</th><th className="r"><Term id="brut">Brut</Term></th><th className="r hidden lg:table-cell"><Term id="cnss">CNSS</Term></th>
                <th className="r hidden lg:table-cell"><Term id="its">ITS</Term></th><th className="r"><Term id="net">Net</Term></th><th className="r hidden sm:table-cell"><Term id="cout">Coût employeur</Term></th>
              </tr></thead>
              <tbody>
                {shownGroups.map(([k, list]) => {
                  const [a, mo] = k.split("-").map(Number);
                  const sum = (f: string) => list.reduce((x, p) => x + p[f], 0);
                  return (
                    <React.Fragment key={k}>
                      <tr className="grp">
                        <td colSpan={7}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[13px] text-ink-900">{periodLabel(a, mo)} <span className="ml-1 font-normal text-slate-500">· {list.length} bulletin(s) · net <span className="num">{num(sum("net"))}</span></span></span>
                            <span className="flex gap-1">
                              <Button size="sm" variant="ghost" icon={<FileSpreadsheet className="h-3.5 w-3.5" />} onClick={() => recapXlsx(a, mo, list)}>État récapitulatif</Button>
                              <Button size="sm" variant="ghost" icon={<Printer className="h-3.5 w-3.5" />} onClick={() => recapPdf(a, mo, list)}>Imprimer</Button>
                              <Button size="sm" variant="ghost" icon={<FileDown className="h-3.5 w-3.5" />} onClick={() => allPdf(a, mo)}>Bulletins PDF</Button>
                            </span>
                          </div>
                        </td>
                      </tr>
                      {list.map((p) => (
                        <tr key={p.id} className={cx("is-link", detail === p.id && "is-selected")} onClick={() => setDetail(p.id)}>
                          <td className="font-mono text-xs text-slate-500">{p.numero}</td>
                          <td><button onClick={(e) => { e.stopPropagation(); setDetail(p.id); }} className="text-left font-medium text-ink-900 hover:underline cursor-pointer">{p.nom} {p.prenom}</button><span className="block text-xs text-slate-400">{p.matricule}</span></td>
                          <td className="r">{num(p.brut)}</td><td className="r hidden lg:table-cell">{num(p.cnss)}</td><td className="r hidden lg:table-cell">{num(p.its)}</td>
                          <td className="r font-medium text-ink-900">{num(p.net)}</td><td className="r hidden sm:table-cell">{num(p.cout)}</td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot><tr>
                <td colSpan={2}>Total de la sélection</td><td className="r">{num(tot("brut"))}</td><td className="r hidden lg:table-cell">{num(tot("cnss"))}</td>
                <td className="r hidden lg:table-cell">{num(tot("its"))}</td><td className="r">{num(tot("net"))}</td><td className="r hidden sm:table-cell">{num(tot("cout"))}</td>
              </tr></tfoot>
            </table>
          </div>
        )}
      </Card>

      {sel && (
        <Drawer open onClose={() => setDetail(null)} title={`${sel.nom} ${sel.prenom}`} subtitle={<>Bulletin <span className="font-mono text-[13px]">{sel.numero}</span> · {periodLabel(sel.annee, sel.mois)}</>}
          footer={<>
            {can("employees.view") && <Link href={`/employes?fiche=${sel.employee_id}`} className="contents"><Button variant="secondary" icon={<User className="h-4 w-4" />}>Fiche salarié</Button></Link>}
            <Link href={`/bulletins/${sel.id}`} className="contents"><Button icon={<Eye className="h-4 w-4" />}>Ouvrir le bulletin</Button></Link>
          </>}>
          <div className="rounded-lg border border-[var(--line)] p-4">
            <p className="text-xs text-slate-500">Net à payer</p>
            <p className="num mt-1 text-[28px] font-semibold tracking-[-0.02em] text-ink-900">{num(sel.net)}<span className="cur">FCFA</span></p>
          </div>
          <h3 className="mt-6 text-xs font-medium uppercase tracking-[0.08em] text-slate-400">Du brut au net</h3>
          <Dl className="mt-1" items={[
            [<Term key="b" id="brut">Salaire brut</Term>, <span key="b" className="num">{num(sel.brut)}</span>],
            [<Term key="c" id="cnss">CNSS salariale</Term>, <span key="c" className="num">− {num(sel.cnss)}</span>],
            [<Term key="i" id="its">ITS</Term>, <span key="i" className="num">− {num(sel.its)}</span>],
            [<Term key="m" id="camu">CAMU</Term>, <span key="m" className="num">− {num(sel.camu)}</span>],
            ["Autres retenues et indemnités", <span key="a" className="num">{num(sel.net - (sel.brut - sel.cnss - sel.its - sel.camu))}</span>],
            [<b key="n" className="font-semibold text-ink-900">Net à payer</b>, <span key="n" className="num font-semibold">{num(sel.net)}</span>],
          ]} />
          <h3 className="mt-6 text-xs font-medium uppercase tracking-[0.08em] text-slate-400">Côté employeur</h3>
          <Dl className="mt-1" items={[
            ["Charges patronales", <span key="p" className="num">{num(sel.patronal)}</span>],
            [<Term key="c" id="cout">Coût employeur</Term>, <span key="c" className="num font-semibold">{num(sel.cout)}</span>],
          ]} />
          <p className="mt-4 text-xs leading-relaxed text-slate-500">Montants enregistrés au moment de la génération du bulletin. Le détail ligne par ligne figure dans le bulletin.</p>
        </Drawer>
      )}
    </>
  );
}
