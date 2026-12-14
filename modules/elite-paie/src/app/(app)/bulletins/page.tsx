"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Calculator, Save, FileDown, Printer, Zap, CheckCircle2, Circle, CircleDot, Info, Eye, ChevronLeft, ChevronRight } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Button, Card, EmptyState, Field, Input, MoneyInput, PageHeader, Progress, SearchInput, Segmented, Select, Spinner, Status, useLoad, useUi, cx } from "@/components/ui";
import { useQuickAction } from "@/lib/quick-action";
import { PayslipView } from "@/components/payslip-view";
import { apiFetch, periodLabel } from "@/lib/client";
import { num, companySettings } from "@/lib/company";
import { EMPTY_INPUTS, MonthInputs } from "@/lib/payroll/engine";
import { payslipsPdf } from "@/lib/pdf";
import { monthPdf, openPrint } from "@/lib/payslip-actions";
import type { PayslipDoc } from "@/lib/payslip-types";
import type { Modele } from "@/lib/permissions";

export default function Page() {
  return <RequirePerm perm="payroll.view"><Bulletins /></RequirePerm>;
}

function Bulletins() {
  const { annee, mois, can, me } = useApp();
  const { toast, confirm } = useUi();
  const S = companySettings(me.company);
  const editable = can("payroll.edit");
  const status = useLoad(() => apiFetch(`/api/payroll?annee=${annee}&mois=${mois}`), [annee, mois]);
  const emps: any[] = status.data?.employees || [];
  const [empId, setEmpId] = useState("");
  const [inputs, setInputs] = useState<MonthInputs>(EMPTY_INPUTS(S.params.joursMois));
  const [info, setInfo] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const [qs, setQs] = useState("");
  const [filtre, setFiltre] = useState<"tous" | "afaire" | "genere">("tous");
  // Menu « Nouveau › Saisir la paie » : place le curseur sur la première saisie
  useQuickAction("saisie", () => { formRef.current?.scrollIntoView({ block: "center" }); formRef.current?.querySelector<HTMLInputElement>("input")?.focus(); });

  useEffect(() => {
    if (!empId && emps.length) setEmpId(emps[0].id);
    if (empId && emps.length && !emps.find((e) => e.id === empId)) setEmpId(emps[0].id);
  }, [emps, empId]);

  // Chargement de la saisie du mois pour l'employé
  useEffect(() => {
    if (!empId) return;
    let alive = true;
    apiFetch(`/api/payroll?employeeId=${empId}&annee=${annee}&mois=${mois}`).then((r) => {
      if (!alive) return;
      setInputs(r.inputs);
      setInfo(r);
      setResult(r.result);
      setDirty(false);
    }).catch((e) => toast("error", e.message));
    return () => { alive = false; };
  }, [empId, annee, mois, toast]);

  // Aperçu en temps réel
  const update = (k: keyof MonthInputs, v: number) => {
    const next = { ...inputs, [k]: v };
    setInputs(next);
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => preview(next), 300);
  };
  const preview = async (inp = inputs) => {
    try {
      const r = await apiFetch("/api/payroll", { body: { action: "preview", employeeId: empId, annee, mois, inputs: inp } });
      setResult(r.result);
    } catch (e: any) { toast("error", e.message); }
  };

  const act = async (action: "save" | "generate") => {
    setBusy(action);
    try {
      const r = await apiFetch("/api/payroll", { body: { action, employeeId: empId, annee, mois, inputs } });
      setDirty(false);
      if (action === "generate") {
        toast("success", `Bulletin ${r.numero} enregistré`);
        r.warnings?.forEach((w: string) => toast("warn", w));
        setInfo((i: any) => ({ ...i, payslip: { id: r.id, numero: r.numero } }));
      } else toast("success", "Saisie du mois enregistrée");
      status.reload();
    } catch (e: any) { toast("error", e.message); } finally { setBusy(null); }
  };

  const generateAll = async () => {
    const ok = await confirm({ title: `Générer tous les bulletins (${emps.length})`, text: <>Tous les employés actifs seront calculés pour <b>{periodLabel(annee, mois)}</b> avec leurs saisies enregistrées (ou les valeurs par défaut). Pensez à enregistrer la saisie en cours.</>, confirm: "Générer" });
    if (!ok) return;
    setBusy("all");
    try {
      const r = await apiFetch("/api/payroll", { body: { action: "generateAll", annee, mois } });
      toast("success", `${r.count} bulletin(s) générés`);
      r.warnings.slice(0, 4).forEach((w: string) => toast("warn", w));
      status.reload();
      if (empId) setInfo((i: any) => ({ ...i }));
    } catch (e: any) { toast("error", e.message); } finally { setBusy(null); }
  };

  const emp = emps.find((e) => e.id === empId);
  const doc: PayslipDoc | null = useMemo(() => {
    if (!result || !info) return null;
    return { numero: info.payslip?.numero && !dirty ? info.payslip.numero : "APERÇU", annee, mois, data: { employee: { ...(info.employee || {}), ...(emp ? { nom: emp.nom, prenom: emp.prenom, matricule: emp.matricule, poste: emp.poste } : {}), anciennete: info.anciennete, tauxAnciennete: info.tauxAnciennete }, company: me.company, inputs, result } };
  }, [result, info, inputs, annee, mois, emp, me.company, dirty]);

  const [full, setFull] = useState<any>(null);
  useEffect(() => {
    if (!empId) return;
    apiFetch(`/api/employees/${empId}`).then((r) => setFull(r.employee)).catch(() => setFull(null));
  }, [empId]);
  const docFull = doc && full ? { ...doc, data: { ...doc.data, employee: { ...full, ...doc.data.employee } } } : doc;

  const pdfOne = (print: boolean) => {
    if (!docFull) return;
    const d = payslipsPdf([docFull], me.company.logo, me.company.modele as Modele);
    print ? openPrint(d) : d.save(`bulletin-${full?.matricule || ""}-${annee}-${String(mois).padStart(2, "0")}.pdf`);
  };
  const pdfAll = async (print: boolean) => {
    setBusy("pdf");
    try {
      const d = await monthPdf(annee, mois, me.company.logo, me.company.modele as Modele);
      print ? openPrint(d) : d.save(`bulletins-${annee}-${String(mois).padStart(2, "0")}.pdf`);
    } catch (e: any) { toast("error", e.message); } finally { setBusy(null); }
  };

  if (status.loading && !status.data) return <Spinner />;
  if (status.error) return <Alert tone="error">{status.error}</Alert>;
  const done = emps.filter((e) => e.payslip_id).length;
  const saisis = emps.filter((e) => !e.payslip_id && e.saisie).length;
  const etat = (e: any) => (e.payslip_id ? "genere" : e.saisie ? "saisi" : "afaire");
  const s = qs.trim().toLowerCase();
  const queue = emps.filter((e) => (filtre === "tous" || (filtre === "genere" ? !!e.payslip_id : !e.payslip_id)) && (!s || `${e.nom} ${e.prenom} ${e.matricule}`.toLowerCase().includes(s)));

  const H = (k: keyof MonthInputs, label: string, hint?: string) => (
    <Field label={label} hint={hint}><Input type="number" min={0} step="0.5" value={inputs[k]} disabled={!editable} onChange={(e) => update(k, Number(e.target.value) || 0)} className="num text-right" /></Field>
  );
  const M = (k: keyof MonthInputs, label: string, hint?: string) => (
    <Field label={label} hint={hint}><MoneyInput value={inputs[k]} disabled={!editable} onChange={(v) => update(k, v)} /></Field>
  );
  const idx = emps.findIndex((e) => e.id === empId);
  const ICON = { genere: <CheckCircle2 className="h-4 w-4 text-emerald-600" />, saisi: <CircleDot className="h-4 w-4 text-amber-500" />, afaire: <Circle className="h-4 w-4 text-slate-300" /> };

  return (
    <>
      <PageHeader title="Paie du mois" subtitle={<>{periodLabel(annee, mois)} · <span className="num font-medium text-slate-700">{done}</span> bulletin(s) générés sur {emps.length}</>}
        actions={<>
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} loading={busy === "pdf"} disabled={!done} onClick={() => pdfAll(true)}>Imprimer le mois</Button>
          <Button variant="secondary" icon={<FileDown className="h-4 w-4" />} disabled={!done || busy === "pdf"} onClick={() => pdfAll(false)}>PDF du mois</Button>
          {editable && <Button icon={<Zap className="h-4 w-4" />} loading={busy === "all"} disabled={!emps.length} onClick={generateAll}>Générer tous ({emps.length})</Button>}
        </>} />
      {!emps.length ? (
        <Card><EmptyState icon={<Calculator />} title="Aucun employé actif" text="Ajoutez des employés pour calculer leurs bulletins." action={can("employees.edit") ? <Link href="/employes"><Button>Gérer les employés</Button></Link> : undefined} /></Card>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-[var(--line)] bg-white px-4 py-3 shadow-[var(--shadow-card)] sm:px-5">
            <div className="min-w-[180px] flex-1">
              <div className="mb-1.5 flex items-baseline justify-between text-xs"><span className="font-medium text-slate-700">Avancement de la période</span><span className="num text-slate-500">{Math.round((done / emps.length) * 100)} %</span></div>
              <Progress value={done} max={emps.length} tone={done === emps.length ? "green" : "brand"} />
            </div>
            <div className="flex gap-5 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">{ICON.genere}<b className="num font-semibold text-ink-900">{done}</b> générés</span>
              <span className="flex items-center gap-1.5">{ICON.saisi}<b className="num font-semibold text-ink-900">{saisis}</b> saisis</span>
              <span className="flex items-center gap-1.5">{ICON.afaire}<b className="num font-semibold text-ink-900">{emps.length - done - saisis}</b> à faire</span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] 2xl:grid-cols-[280px_minmax(340px,420px)_minmax(0,1fr)]">
            {/* File des salariés */}
            <Card pad={false} className="self-start lg:sticky lg:top-20">
              <div className="space-y-2 border-b border-[var(--line-soft)] p-3">
                <SearchInput value={qs} onChange={setQs} placeholder="Salarié, matricule…" />
                <Segmented full label="État du bulletin" value={filtre} onChange={setFiltre} items={[
                  { id: "tous", label: "Tous", count: emps.length }, { id: "afaire", label: "À faire", count: emps.length - done }, { id: "genere", label: "Générés", count: done },
                ]} />
              </div>
              <Select value={empId} onChange={(e) => setEmpId(e.target.value)} aria-label="Salarié" className="m-3 !w-[calc(100%-24px)] lg:hidden">
                {queue.map((e) => <option key={e.id} value={e.id}>{e.nom} {e.prenom} · {e.matricule}{e.payslip_id ? " ✓" : ""}</option>)}
              </Select>
              <ul className="scroll-thin hidden max-h-[60vh] overflow-y-auto py-1 lg:block" aria-label="Salariés de la période">
                {!queue.length && <li className="px-4 py-6 text-center text-xs text-slate-500">Aucun salarié dans cette vue.</li>}
                {queue.map((e) => (
                  <li key={e.id}>
                    <button onClick={() => setEmpId(e.id)} aria-current={e.id === empId ? "true" : undefined}
                      className={cx("flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors cursor-pointer", e.id === empId ? "bg-brand-50/70 shadow-[inset_2px_0_0_var(--color-brand-600)]" : "hover:bg-slate-50")}>
                      {ICON[etat(e) as keyof typeof ICON]}
                      <span className="min-w-0 flex-1">
                        <span className={cx("block truncate", e.id === empId ? "font-medium text-ink-900" : "text-slate-700")}>{e.nom} {e.prenom}</span>
                        <span className="block text-[11px] text-slate-400">{e.matricule}</span>
                      </span>
                      {e.payslip_id && <span className="num text-xs text-slate-500">{num(e.net)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>

            {/* Saisie du mois */}
            <div className="min-w-0 space-y-4">
              <Card pad={false}>
                <div className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-ink-900">{emp ? `${emp.nom} ${emp.prenom}` : "Salarié"}</h2>
                    <p className="truncate text-xs text-slate-500">{emp?.poste || "Poste non renseigné"} · {emp?.matricule}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button aria-label="Salarié précédent" disabled={idx <= 0} onClick={() => setEmpId(emps[idx - 1].id)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line)] text-slate-500 hover:bg-slate-50 disabled:opacity-40 sm:h-8 sm:w-8 cursor-pointer"><ChevronLeft className="h-4 w-4" /></button>
                    <span className="num px-1 text-xs text-slate-500">{idx + 1}/{emps.length}</span>
                    <button aria-label="Salarié suivant" disabled={idx >= emps.length - 1} onClick={() => setEmpId(emps[idx + 1].id)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line)] text-slate-500 hover:bg-slate-50 disabled:opacity-40 sm:h-8 sm:w-8 cursor-pointer"><ChevronRight className="h-4 w-4" /></button>
                  </div>
                </div>
                <div ref={formRef} className="space-y-6 p-4 sm:p-5">
                  <section>
                    <h3 className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-slate-400">Présence et heures</h3>
                    {info?.joursConges > 0 && <div className="mb-3"><Alert tone="info">{info.joursConges} jour(s) de congé non payé validé(s) ce mois : déjà retirés des jours présents par défaut.</Alert></div>}
                    <div className="grid grid-cols-2 gap-3">
                      {H("joursPresents", "Jours présents", `sur ${S.params.joursMois} jours`)}
                      {H("heuresDeduites", "Heures déduites", "absences non justifiées")}
                      {H("hs10", "Heures sup. à 10 %")}
                      {H("hs25", "Heures sup. à 25 %", "soir / week-end")}
                      {H("hs50", "Heures sup. à 50 %", "nuit")}
                      {H("hs100", "Heures sup. à 100 %", "dimanches et fériés")}
                    </div>
                  </section>
                  <section>
                    <h3 className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-slate-400">Primes et retenues du mois</h3>
                    <div className="grid grid-cols-2 gap-3">
                      {M("primeExceptionnelle", "Prime exceptionnelle")}
                      {M("acompte", "Acompte")}
                      {M("avance", "Avance sur salaire")}
                      {M("pharmacie", "Pharmacie")}
                      {M("bonCaisse", "Bon de caisse", "part versée en bons")}
                    </div>
                  </section>
                </div>
                {editable && (
                  <div className="sticky bottom-16 z-10 flex flex-wrap gap-2 rounded-b-xl border-t border-[var(--line-soft)] bg-white/95 p-3 backdrop-blur lg:bottom-0 sm:px-5">
                    <Button variant="ghost" icon={<Calculator className="h-4 w-4" />} onClick={() => preview()}>Recalculer</Button>
                    <Button variant="secondary" icon={<Save className="h-4 w-4" />} loading={busy === "save"} onClick={() => act("save")}>Enregistrer la saisie</Button>
                    <Button className="flex-1" icon={<CheckCircle2 className="h-4 w-4" />} loading={busy === "generate"} onClick={() => act("generate")}>Générer le bulletin</Button>
                  </div>
                )}
              </Card>
            </div>

            {/* Aperçu du bulletin */}
            <div className="min-w-0 space-y-3 lg:col-span-2 2xl:col-span-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm">
                  {dirty ? <Status tone="orange">Modifications non enregistrées</Status> : info?.payslip ? <Status tone="green">Bulletin {info.payslip.numero} enregistré</Status> : <Status tone="gray">Aperçu, non enregistré</Status>}
                </div>
                <div className="flex gap-2">
                  {info?.payslip && !dirty && <Link href={`/bulletins/${info.payslip.id}`}><Button size="sm" variant="ghost" icon={<Eye className="h-4 w-4" />}>Ouvrir</Button></Link>}
                  <Button size="sm" variant="secondary" icon={<Printer className="h-4 w-4" />} disabled={!docFull} onClick={() => pdfOne(true)}>Imprimer</Button>
                  <Button size="sm" variant="secondary" icon={<FileDown className="h-4 w-4" />} disabled={!docFull} onClick={() => pdfOne(false)}>PDF</Button>
                </div>
              </div>
              {docFull ? <PayslipView p={docFull} logo={me.company.logo} modele={me.company.modele} comptes={can("accounting.view") ? S.comptes : undefined} nonNational={full?.personnel === "non_national"} /> : <Spinner compact />}
              <p className="flex items-start gap-1.5 text-xs text-slate-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Calcul selon les paramètres de l'entreprise (Mon entreprise › Paramètres de paie). Vérifiez les montants avant diffusion : les taux légaux doivent être contrôlés à chaque loi de finances.</p>
            </div>
          </div>
        </>
      )}
    </>
  );
}
