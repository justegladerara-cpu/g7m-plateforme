"use client";

import { useMemo, useState } from "react";
import { Plus, Check, X, Trash2, CalendarDays, Download, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Badge, Button, Card, EmptyState, Field, IconButton, Input, Modal, PageHeader, SearchInput, Segmented, Select, Spinner, StatCard, StatGrid, Status, Tabs, Textarea, Toolbar, useLoad, useUi, cx } from "@/components/ui";
import { useQuickAction } from "@/lib/quick-action";
import { apiFetch, fmtDate } from "@/lib/client";
import { LEAVE_TYPES, LeaveType, MOIS, joursFeries, joursOuvrables, toISO } from "@/lib/hr";
import { exportXlsx } from "@/lib/excel";
import { companySettings } from "@/lib/company";
import Link from "next/link";

export default function Page() {
  return <RequirePerm perm="leaves.view"><Conges /></RequirePerm>;
}

const STATUT: Record<string, [string, any]> = { en_attente: ["En attente", "orange"], valide: ["Validé", "green"], refuse: ["Refusé", "red"] };
const COLORS: Record<LeaveType, string> = { annuel: "bg-emerald-500", maladie: "bg-sky-500", maternite: "bg-pink-500", sans_solde: "bg-amber-500" };

function Conges() {
  const { me, can, annee: gA, mois: gM } = useApp();
  const { toast, confirm } = useUi();
  const [tab, setTab] = useState<"demandes" | "soldes" | "calendrier">("demandes");
  const annee = new Date().getFullYear();
  const { data, loading, error, reload } = useLoad(() => apiFetch("/api/leaves"), []);
  const emps = useLoad(() => apiFetch("/api/employees"), []);
  const [form, setForm] = useState<any>(null);
  const [depart, setDepart] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [filtre, setFiltre] = useState<"" | "en_attente" | "valide" | "refuse">("");
  const [qs, setQs] = useState("");
  const nouvelle = () => setForm({ employee_id: "", type: "annuel", date_debut: "", date_fin: "", notes: "" });
  useQuickAction("nouveau", () => editable && nouvelle());
  const editable = can("leaves.edit");
  const S = companySettings(me.company);
  const soldeChoisi = form?.employee_id ? data?.soldes.find((s: any) => s.employee_id === form.employee_id) : null;
  const saveDepart = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/leaves", { method: "PATCH", body: depart });
      toast("success", "Point de départ enregistré");
      setDepart(null);
      reload();
    } catch (e: any) { toast("error", e.message); } finally { setBusy(false); }
  };

  const jours = form?.date_debut && form?.date_fin && form.date_fin >= form.date_debut
    ? form.type === "maternite" ? Math.round((+new Date(form.date_fin) - +new Date(form.date_debut)) / 86400000) + 1 : joursOuvrables(form.date_debut, form.date_fin)
    : 0;

  const save = async () => {
    setBusy(true);
    try {
      const r = await apiFetch("/api/leaves", { body: form });
      toast("success", `Demande enregistrée (${r.jours} jour(s))`);
      if (r.avertissement) toast("warn", r.avertissement);
      setForm(null);
      reload();
    } catch (e: any) { toast("error", e.message); } finally { setBusy(false); }
  };
  const decide = async (id: string, statut: string) => {
    try {
      await apiFetch("/api/leaves", { method: "PUT", body: { id, statut } });
      toast("success", statut === "valide" ? "Congé validé" : statut === "refuse" ? "Demande refusée" : "Demande remise en attente");
      reload();
    } catch (e: any) { toast("error", e.message); }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const s = qs.trim().toLowerCase();
  const base: any[] = data.leaves.filter((l: any) => !s || `${l.nom} ${l.prenom}`.toLowerCase().includes(s));
  const leaves: any[] = base.filter((l: any) => !filtre || l.statut === filtre);
  const attente = data.leaves.filter((l: any) => l.statut === "en_attente").length;
  const today = toISO(new Date());
  const absents = data.leaves.filter((l: any) => l.statut === "valide" && l.date_debut <= today && l.date_fin >= today).length;
  const soldeTotal = data.soldes.reduce((x: number, so: any) => x + Math.max(0, so.restant), 0);

  return (
    <>
      <PageHeader title="Congés et absences" subtitle="26 jours ouvrables par an (Code du travail), plus les jours d'ancienneté de votre barème."
        actions={<>
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => exportXlsx(`conges-${annee}.xlsx`, [
            { name: "Demandes", head: ["Employé", "Type", "Début", "Fin", "Jours", "Statut", "Notes"], rows: data.leaves.map((l: any) => [`${l.nom} ${l.prenom}`, LEAVE_TYPES[l.type as LeaveType], l.date_debut, l.date_fin, l.jours, STATUT[l.statut][0], l.notes]) },
            { name: "Soldes", head: ["Matricule", "Employé", "Acquis depuis", "Droit annuel", "Jours acquis", "Jours pris", "Réservés", "Jours restants"], rows: data.soldes.map((s: any) => [s.matricule, `${s.nom} ${s.prenom}`, s.depuis, s.droit_annuel, s.acquis, s.pris, s.reserve, s.restant]) },
          ])}>Exporter</Button>
          {editable && <Button icon={<Plus className="h-4 w-4" />} onClick={nouvelle}>Nouvelle demande</Button>}
        </>} />
      <StatGrid cols={3} className="mb-6">
        <StatCard label="Demandes en attente" value={attente} sub={attente ? "à valider ou refuser" : "aucune demande en attente"} />
        <StatCard label="Absents aujourd'hui" value={absents} sub="congés validés en cours" />
        <StatCard label="Jours de congé acquis restants" value={soldeTotal.toLocaleString("fr-FR")} sub="cumul des soldes positifs" />
      </StatGrid>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: "demandes", label: <span className="flex items-center gap-2">Demandes {attente > 0 && <Badge tone="orange">{attente}</Badge>}</span> },
        { id: "soldes", label: "Soldes par employé" }, { id: "calendrier", label: "Calendrier" },
      ]} />

      {tab === "demandes" && (
        <Card pad={false}>
          <Toolbar className="justify-between">
            <Segmented label="Statut de la demande" value={filtre} onChange={setFiltre} items={[
              { id: "", label: "Toutes", count: base.length }, { id: "en_attente", label: "En attente", count: base.filter((l) => l.statut === "en_attente").length },
              { id: "valide", label: "Validées", count: base.filter((l) => l.statut === "valide").length }, { id: "refuse", label: "Refusées", count: base.filter((l) => l.statut === "refuse").length },
            ]} />
            <SearchInput value={qs} onChange={setQs} placeholder="Salarié…" className="w-full sm:w-60" />
          </Toolbar>
          {!leaves.length ? <EmptyState icon={<CalendarDays />} title="Aucune demande" text={data.leaves.length ? "Aucune demande dans cette vue." : "Les demandes de congé et absences enregistrées apparaîtront ici."} /> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Salarié</th><th>Type</th><th>Du</th><th>Au</th><th className="r">Jours</th><th>Statut</th><th className="hidden xl:table-cell">Notes</th>{editable && <th><span className="sr-only">Actions</span></th>}</tr></thead>
                <tbody>
                  {leaves.map((l) => (
                    <tr key={l.id}>
                      <td className="font-medium text-ink-900">{l.nom} {l.prenom}</td>
                      <td><span className="flex items-center gap-1.5"><i className={cx("h-2 w-2 rounded-full", COLORS[l.type as LeaveType])} />{LEAVE_TYPES[l.type as LeaveType]}</span></td>
                      <td className="num whitespace-nowrap">{fmtDate(l.date_debut)}</td><td className="num whitespace-nowrap">{fmtDate(l.date_fin)}</td><td className="r">{l.jours}</td>
                      <td><Status tone={STATUT[l.statut][1]}>{STATUT[l.statut][0]}</Status></td>
                      <td className="hidden max-w-[220px] truncate text-xs text-slate-500 xl:table-cell" title={l.notes}>{l.notes}</td>
                      {editable && <td className="whitespace-nowrap text-right">
                        {l.statut === "en_attente" ? <>
                          <Button size="sm" variant="ghost" icon={<Check className="h-3.5 w-3.5 text-emerald-600" />} onClick={() => decide(l.id, "valide")}>Valider</Button>
                          <Button size="sm" variant="ghost" icon={<X className="h-3.5 w-3.5 text-red-600" />} onClick={() => decide(l.id, "refuse")}>Refuser</Button>
                        </> : <Button size="sm" variant="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => decide(l.id, "en_attente")}>Réviser</Button>}
                        <IconButton label="Supprimer la demande" tone="danger" onClick={async () => {
                          if (await confirm({ title: "Supprimer cette demande ?", text: "Les bulletins déjà générés ne sont pas recalculés automatiquement.", danger: true, confirm: "Supprimer" }))
                            apiFetch(`/api/leaves?id=${l.id}`, { method: "DELETE" }).then(() => { toast("success", "Demande supprimée"); reload(); }).catch((e) => toast("error", e.message));
                        }}><Trash2 className="h-4 w-4" /></IconButton>
                      </td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-[var(--line-soft)] px-4 py-3 text-xs leading-relaxed text-slate-500 sm:px-5">Un congé annuel ou maladie validé maintient le salaire. Un congé sans solde retire ses jours ouvrables des jours présents ; un congé maternité en retire la moitié (l'employeur verse la moitié du salaire, la caisse l'autre moitié).</p>
        </Card>
      )}

      {tab === "soldes" && (
        <>
          <Card className="mb-5" title="Calcul du solde">
            <div className="grid gap-4 text-sm md:grid-cols-3">
              <div>
                <p className="font-semibold text-ink-900">1. Droit annuel</p>
                <p className="mt-1 text-slate-600">26 jours ouvrables par an, plus les jours d'ancienneté du barème de l'entreprise :</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {S.majorationConges.length ? S.majorationConges.map(([a, j]) => <Badge key={a} tone="blue">{a} ans : +{j} j</Badge>) : <span className="text-xs text-slate-500">aucun jour supplémentaire</span>}
                </div>
                {can("company.manage") && <Link href="/entreprise?tab=parametres" className="mt-2 inline-block text-xs font-medium text-brand-700 hover:underline">Modifier le barème</Link>}
              </div>
              <div>
                <p className="font-semibold text-ink-900">2. Point de départ</p>
                <p className="mt-1 text-slate-600">Les jours s'acquièrent chaque mois depuis le dernier congé du salarié (à renseigner ci-dessous), sinon depuis l'embauche, sur 3 ans au plus (prescription).</p>
              </div>
              <div>
                <p className="font-semibold text-ink-900">3. Déductions</p>
                <p className="mt-1 text-slate-600">Congés annuels validés depuis le point de départ, et demandes en attente réservées. Maladie, maternité et sans solde ne changent pas le solde.</p>
              </div>
            </div>
          </Card>
          <Card pad={false} title="Soldes de congé annuel à ce jour">
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Employé</th><th>Acquis depuis</th><th className="r">Droit / an</th><th className="r">Acquis</th><th className="r">Pris</th><th className="r">Réservés</th><th className="r">Restant</th>{editable && <th />}</tr></thead>
                <tbody>
                  {data.soldes.map((s: any) => (
                    <tr key={s.employee_id}>
                      <td><p className="font-medium text-ink-900">{s.nom} {s.prenom}</p><p className="font-mono text-xs text-slate-500">{s.matricule}</p></td>
                      <td className="text-xs">{fmtDate(s.depuis)} <span className="text-slate-500">{s.dernier_conge ? "(dernier congé)" : "(embauche)"}</span>{s.prescrit && <Badge tone="orange">3 ans max.</Badge>}</td>
                      <td className="r">{s.droit_annuel} j</td>
                      <td className="r">{s.acquis.toLocaleString("fr-FR")}{s.report ? <span className="block text-xs text-slate-500">dont report {s.report}</span> : null}</td>
                      <td className="r">{s.pris}</td>
                      <td className="r">{s.reserve || "—"}</td>
                      <td className={cx("r font-semibold", s.restant < 0 ? "text-red-600" : "text-ink-900")}>{s.restant.toLocaleString("fr-FR")}</td>
                      {editable && <td className="text-right"><Button size="sm" variant="ghost" onClick={() => setDepart({ employee_id: s.employee_id, nom: `${s.prenom} ${s.nom}`, dernier_conge: s.dernier_conge || "", conges_report: s.report })}>Point de départ</Button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {tab === "calendrier" && <Calendrier leaves={data.leaves.filter((l: any) => l.statut === "valide")} initA={gA} initM={gM} />}

      <Modal open={!!form} onClose={() => setForm(null)} title="Nouvelle demande de congé"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Annuler</Button><Button loading={busy} disabled={!form?.employee_id || !jours} onClick={save}>Enregistrer la demande</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employé" required className="sm:col-span-2"><Select value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}><option value="">— Choisir —</option>{(emps.data?.employees || []).filter((e: any) => e.statut === "actif").map((e: any) => <option key={e.id} value={e.id}>{e.nom} {e.prenom}</option>)}</Select></Field>
            <Field label="Type de congé" required className="sm:col-span-2"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{Object.entries(LEAVE_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Date de début" required><Input type="date" value={form.date_debut} onChange={(e) => setForm({ ...form, date_debut: e.target.value })} /></Field>
            <Field label="Date de fin" required><Input type="date" value={form.date_fin} onChange={(e) => setForm({ ...form, date_fin: e.target.value })} /></Field>
            <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} placeholder="ex. certificat médical fourni" onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            {jours > 0 && <div className="sm:col-span-2"><Alert tone="info"><b>{jours}</b> jour(s) {form.type === "maternite" ? "calendaires (15 semaines dont 9 après l'accouchement)" : "ouvrables (lundi au samedi, hors jours fériés)"}.</Alert></div>}
            {form.type === "annuel" && soldeChoisi && <div className="sm:col-span-2 text-xs text-slate-600">Solde disponible de l'employé : <b className={soldeChoisi.restant - jours < 0 ? "text-red-600" : "text-brand-700"}>{soldeChoisi.restant.toLocaleString("fr-FR")} jour(s)</b>{jours ? `, ${(soldeChoisi.restant - jours).toLocaleString("fr-FR")} après cette demande` : ""}.</div>}
          </div>
        )}
      </Modal>

      <Modal open={!!depart} onClose={() => setDepart(null)} title={`Point de départ des congés — ${depart?.nom || ""}`} size="sm"
        footer={<><Button variant="secondary" onClick={() => setDepart(null)}>Annuler</Button><Button loading={busy} onClick={saveDepart}>Enregistrer</Button></>}>
        {depart && (
          <div className="space-y-4">
            <Field label="Date de fin du dernier congé annuel" hint="Laissez vide pour compter depuis l'embauche (3 ans au plus).">
              <Input type="date" max={toISO(new Date())} value={depart.dernier_conge} onChange={(e) => setDepart({ ...depart, dernier_conge: e.target.value })} />
            </Field>
            <Field label="Ajustement manuel (jours)" hint="Jours à ajouter (ou retirer avec un signe moins) : reprise d'un solde, régularisation…">
              <Input type="number" step="0.5" value={depart.conges_report} onChange={(e) => setDepart({ ...depart, conges_report: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}

function Calendrier({ leaves, initA, initM }: { leaves: any[]; initA: number; initM: number }) {
  const [a, setA] = useState(initA);
  const [m, setM] = useState(initM);
  const feries = useMemo(() => joursFeries(a), [a]);
  const first = new Date(a, m - 1, 1);
  const days = new Date(a, m, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => i - offset + 1);
  const shift = (d: number) => { const t = a * 12 + m - 1 + d; setA(Math.floor(t / 12)); setM((t % 12) + 1); };
  return (
    <Card title={`${MOIS[m - 1]} ${a}`} actions={<><IconButton label="Mois précédent" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></IconButton><IconButton label="Mois suivant" onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></IconButton></>}>
      <div className="scroll-thin overflow-x-auto"><div className="grid min-w-[560px] grid-cols-7 gap-px overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--line)] text-xs">
        {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => <div key={d} className="bg-slate-50 px-2 py-1.5 text-center font-semibold text-slate-500">{d}</div>)}
        {cells.map((d, i) => {
          if (d < 1 || d > days) return <div key={i} className="min-h-[86px] bg-slate-50/60" />;
          const iso = toISO(new Date(a, m - 1, d));
          const ls = leaves.filter((l) => l.date_debut <= iso && l.date_fin >= iso);
          const fe = feries.get(iso);
          const sunday = (i % 7) === 6;
          return (
            <div key={i} className={cx("min-h-[86px] bg-white p-1.5", (sunday || fe) && "bg-slate-50")}>
              <div className="flex items-center justify-between"><span className={cx("font-semibold", iso === toISO(new Date()) ? "rounded bg-brand-600 px-1 text-white" : "text-slate-600")}>{d}</span>{fe && <span className="truncate text-[9px] text-slate-400" title={fe}>{fe}</span>}</div>
              <div className="mt-1 space-y-0.5">
                {ls.slice(0, 3).map((l) => <div key={l.id} title={`${l.prenom} ${l.nom} — ${LEAVE_TYPES[l.type as LeaveType]}`} className={cx("truncate rounded px-1 py-0.5 text-[10px] font-medium text-white", COLORS[l.type as LeaveType])}>{l.prenom} {l.nom[0]}.</div>)}
                {ls.length > 3 && <div className="text-[10px] text-slate-500">+{ls.length - 3}</div>}
              </div>
            </div>
          );
        })}
      </div></div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">{(Object.keys(LEAVE_TYPES) as LeaveType[]).map((t) => <span key={t} className="flex items-center gap-1.5"><i className={cx("h-2.5 w-2.5 rounded-sm", COLORS[t])} />{LEAVE_TYPES[t]}</span>)}</div>
    </Card>
  );
}
