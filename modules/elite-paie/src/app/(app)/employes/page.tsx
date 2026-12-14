"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Upload, Download, Pencil, Trash2, Users, Sparkles, FileText, ChevronRight, Phone, Mail } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Badge, Button, Card, Dl, Drawer, EmptyState, FilterChip, PageHeader, SearchInput, Segmented, Spinner, Status, Alert, SortTh, Pagination, Term, Toolbar, useTable, useLoad, useUi, cx } from "@/components/ui";
import { EmployeeModal, EmployeeForm } from "@/components/employee-form";
import { ImportModal } from "@/components/import-modal";
import { FictifsModal } from "@/components/fictifs-modal";
import { apiFetch, fmtDate, periodLabel } from "@/lib/client";
import { num, companySettings } from "@/lib/company";
import { exportXlsx } from "@/lib/excel";
import { anneesService, tauxAnciennete } from "@/lib/payroll/params";
import { CONTRAT, PERSONNEL, SITUATION } from "@/lib/payslip-types";
import { useQuickAction } from "@/lib/quick-action";

export default function Page() {
  return <RequirePerm perm="employees.view"><Employes /></RequirePerm>;
}

const initials = (e: any) => ((e.prenom?.[0] || "") + (e.nom?.[0] || "")).toUpperCase();
const isDemo = (e: any) => String(e.email || "").endsWith("@exemple.test");

function Avatar({ e, size = "md" }: { e: any; size?: "md" | "lg" }) {
  return (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-600 ring-1 ring-inset ring-slate-200",
      size === "lg" ? "h-12 w-12 text-sm" : "h-8 w-8 text-[11px]")}>{initials(e)}</span>
  );
}

function Employes() {
  const { can, me } = useApp();
  const { toast, confirm } = useUi();
  const { data, loading, error, reload } = useLoad(() => apiFetch("/api/employees"), []);
  const [edit, setEdit] = useState<EmployeeForm | null>(null);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [fictifsOpen, setFictifsOpen] = useState(false);
  const [qs, setQs] = useState("");
  const [statut, setStatut] = useState<"actif" | "inactif" | "tous">("actif");
  const [dept, setDept] = useState("");
  const [contrat, setContrat] = useState("");
  const [personnel, setPersonnel] = useState("");
  const [fiche, setFiche] = useState<string | null>(null);
  const S = companySettings(me.company);
  const editable = can("employees.edit");
  const all: any[] = data?.employees || [];

  const nouveau = () => { setEdit(null); setOpen(true); };
  useQuickAction("nouveau", () => editable && nouveau());
  useQuickAction("import", () => editable && setImportOpen(true));
  // Recherche globale : ?fiche=<id> ouvre la fiche, ?q=<texte> filtre la liste
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const q = p.get("q"); const f = p.get("fiche");
    if (q) { setQs(q); setStatut("tous"); }
    if (f) setFiche(f);
  }, []);

  const base = useMemo(() => {
    const s = qs.trim().toLowerCase();
    return all.filter((e) => (!dept || e.departement === dept) && (!contrat || e.type_contrat === contrat) && (!personnel || e.personnel === personnel) &&
      (!s || `${e.nom} ${e.prenom} ${e.matricule} ${e.poste} ${e.departement}`.toLowerCase().includes(s)));
  }, [all, qs, dept, contrat, personnel]);
  const list = useMemo(() => base.filter((e) => statut === "tous" || e.statut === statut), [base, statut]);
  const T = useTable(list, {
    initial: ["nom", "asc"], pageSize: 25,
    sort: { matricule: (e: any) => e.matricule, nom: (e: any) => `${e.nom} ${e.prenom}`, poste: (e: any) => e.poste || "", departement: (e: any) => e.departement || "",
      contrat: (e: any) => e.type_contrat, embauche: (e: any) => e.date_embauche || "", salaire: (e: any) => +e.salaire_base },
  });
  const depts = [...new Set(all.map((e) => e.departement).filter(Boolean))].sort() as string[];
  const types = [...new Set(all.map((e) => e.type_contrat))] as string[];
  const filtres = [dept, contrat, personnel, qs].filter(Boolean).length;

  const del = async (e: any) => {
    const ok = await confirm({
      title: "Supprimer cet employé ?",
      text: <>La suppression de <b>{e.prenom} {e.nom}</b> supprime aussi <b>tous ses bulletins de paie</b>, contrats, congés et documents. Cette action est irréversible. Pour un départ, préférez le statut « Inactif ».</>,
      confirm: "Supprimer définitivement", danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/employees/${e.id}`, { method: "DELETE" });
      toast("success", "Employé supprimé");
      setFiche(null);
      reload();
    } catch (x: any) { toast("error", x.message); }
  };

  const exporter = () => exportXlsx(`employes-${me.company.raison_sociale}.xlsx`, [{
    name: "Employés",
    head: ["Matricule", "Nom", "Prénom", "Poste", "Département", "Personnel", "Contrat", "Embauche", "Statut", "Situation", "Enfants", "Salaire de base", "Sursalaire", "Prime rentabilité", "Prime diplôme", "Prime logement", "Indemnité congés", "Autres gains", "Indemnité transport", "Indemnité représentation", "Banque", "RIB", "N° CNSS", "Téléphone", "Email"],
    rows: T.all.map((e: any) => [e.matricule, e.nom, e.prenom, e.poste, e.departement, PERSONNEL[e.personnel as keyof typeof PERSONNEL], CONTRAT[e.type_contrat as keyof typeof CONTRAT], e.date_embauche, e.statut, SITUATION[e.situation as keyof typeof SITUATION], e.enfants, e.salaire_base, e.sursalaire, e.prime_rentabilite, e.prime_diplome, e.prime_logement, e.indemnite_conges, e.autres_gains, e.indem_transport, e.indem_representation, e.banque, e.rib, e.numero_cnss, e.telephone, e.email]),
  }]);

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const actifs = all.filter((e) => e.statut === "actif");
  const current = fiche ? all.find((e) => e.id === fiche) : null;

  return (
    <>
      <PageHeader title="Employés" subtitle={<>{actifs.length} actif(s) · masse salariale de base <span className="num font-medium text-slate-700">{num(actifs.reduce((s, e) => s + e.salaire_base, 0))}</span> FCFA par mois</>}
        actions={<>
          {editable && <Button variant="ghost" icon={<Sparkles className="h-4 w-4" />} onClick={() => setFictifsOpen(true)} title="Créer des salariés fictifs pour une démonstration">Salariés de test</Button>}
          {editable && <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => setImportOpen(true)}>Importer</Button>}
          {editable && <Button icon={<Plus className="h-4 w-4" />} onClick={nouveau}>Nouvel employé</Button>}
        </>} />

      <Card pad={false}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] px-3 pt-3 pb-3 sm:px-4">
          <Segmented label="Statut" value={statut} onChange={setStatut} items={[
            { id: "actif", label: "Actifs", count: base.filter((e) => e.statut === "actif").length },
            { id: "inactif", label: "Sortis", count: base.filter((e) => e.statut !== "actif").length },
            { id: "tous", label: "Tous", count: base.length },
          ]} />
          <Button size="sm" variant="secondary" icon={<Download className="h-3.5 w-3.5" />} onClick={exporter} disabled={!list.length} title="Exporte la liste telle qu'elle est filtrée">Exporter ({list.length})</Button>
        </div>
        <Toolbar>
          <SearchInput value={qs} onChange={setQs} placeholder="Nom, matricule, poste…" className="w-full sm:w-72" />
          <FilterChip label="Département" value={dept} onChange={setDept} options={depts.map((d) => ({ value: d, label: d }))} />
          <FilterChip label="Contrat" value={contrat} onChange={setContrat} options={types.map((t) => ({ value: t, label: CONTRAT[t as keyof typeof CONTRAT] || t }))} />
          <FilterChip label="Personnel" value={personnel} onChange={setPersonnel} options={Object.entries(PERSONNEL).map(([v, l]) => ({ value: v, label: l as string }))} />
          {filtres > 0 && <button onClick={() => { setQs(""); setDept(""); setContrat(""); setPersonnel(""); }} className="min-h-11 px-2 text-[13px] font-medium text-brand-700 hover:underline sm:min-h-8 cursor-pointer">Effacer les filtres</button>}
        </Toolbar>

        {!list.length ? (
          <EmptyState icon={<Users />} title={all.length ? "Aucun résultat" : "Aucun employé"}
            text={all.length ? "Aucun salarié ne correspond à ces critères. Modifiez la recherche ou les filtres." : "Ajoutez vos employés un par un ou importez-les depuis un fichier Excel."}
            action={editable && !all.length ? <Button icon={<Plus className="h-4 w-4" />} onClick={nouveau}>Ajouter un employé</Button> : undefined} />
        ) : (
          <>
            {/* Ordinateur : registre triable */}
            <div className="scroll-thin hidden max-h-[68vh] overflow-auto md:block">
              <table className="tbl">
                <thead><tr>
                  <SortTh label="Salarié" k="nom" t={T} /><SortTh label="Matricule" k="matricule" t={T} /><SortTh label="Département" k="departement" t={T} />
                  <SortTh label="Contrat" k="contrat" t={T} /><SortTh label="Embauche" k="embauche" t={T} />
                  <SortTh label={<Term id="base">Salaire de base</Term>} k="salaire" t={T} right /><th><span className="sr-only">Ouvrir</span></th>
                </tr></thead>
                <tbody>
                  {T.rows.map((e: any) => (
                    <tr key={e.id} className={cx("is-link", fiche === e.id && "is-selected")} onClick={() => setFiche(e.id)}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar e={e} />
                          <div className="min-w-0">
                            <button onClick={(x) => { x.stopPropagation(); setFiche(e.id); }} className="block truncate text-left font-medium text-ink-900 hover:underline cursor-pointer">{e.nom} {e.prenom}</button>
                            <span className="block truncate text-xs text-slate-500">{e.poste || "Poste non renseigné"}</span>
                          </div>
                          {isDemo(e) && <Badge tone="orange" title="Salarié fictif créé pour une démonstration">Démo</Badge>}
                        </div>
                      </td>
                      <td className="font-mono text-xs text-slate-500">{e.matricule}</td>
                      <td>{e.departement || <span className="text-slate-400">—</span>}</td>
                      <td>
                        <span className="text-slate-700">{CONTRAT[e.type_contrat as keyof typeof CONTRAT]}</span>
                        {e.personnel === "non_national" && <span className="ml-1.5 text-xs text-slate-400">· non national</span>}
                        {e.statut !== "actif" && <span className="ml-1.5"><Status tone="gray">Sorti</Status></span>}
                      </td>
                      <td className="num whitespace-nowrap text-slate-500">{fmtDate(e.date_embauche)}</td>
                      <td className="r font-medium text-ink-900">{num(e.salaire_base)}</td>
                      <td className="w-8 text-right"><ChevronRight className="inline h-4 w-4 text-slate-300" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile : liste compacte */}
            <ul className="divide-y divide-[var(--line-soft)] md:hidden">
              {T.rows.map((e: any) => (
                <li key={e.id}>
                  <button onClick={() => setFiche(e.id)} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left active:bg-slate-50 cursor-pointer">
                    <Avatar e={e} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5"><span className="truncate text-sm font-medium text-ink-900">{e.nom} {e.prenom}</span>{isDemo(e) && <Badge tone="orange">Démo</Badge>}</span>
                      <span className="block truncate text-xs text-slate-500">{e.poste || "Poste non renseigné"} · {CONTRAT[e.type_contrat as keyof typeof CONTRAT]}</span>
                    </span>
                    <span className="num text-right text-sm font-medium text-ink-900">{num(e.salaire_base)}<span className="block text-[11px] font-normal text-slate-400">FCFA</span></span>
                  </button>
                </li>
              ))}
            </ul>
            <Pagination t={T} label="salariés" />
          </>
        )}
      </Card>
      {!editable && <p className="mt-4 text-xs text-slate-500">Lecture seule : votre rôle ne permet pas de modifier les employés.</p>}

      <EmployeeDrawer e={current} onClose={() => setFiche(null)} editable={editable} canPay={can("history.view") || can("payroll.view")}
        anciennete={(x) => { const ans = anneesService(x.date_embauche, new Date()); return x.date_embauche ? `${ans} an(s) · prime ${tauxAnciennete(ans, S.baremeAnciennete)} %` : "—"; }}
        onEdit={(x) => { setEdit(x); setOpen(true); }} onDelete={del} />
      <EmployeeModal open={open} onClose={() => setOpen(false)} initial={edit} onSaved={reload} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onDone={reload} />
      <FictifsModal open={fictifsOpen} onClose={() => setFictifsOpen(false)} onDone={reload} actifs={actifs.length} />
    </>
  );
}

/** Fiche salarié en panneau latéral : l'essentiel, les derniers bulletins, les actions. */
function EmployeeDrawer({ e, onClose, editable, canPay, anciennete, onEdit, onDelete }: {
  e: any; onClose: () => void; editable: boolean; canPay: boolean; anciennete: (e: any) => string; onEdit: (e: any) => void; onDelete: (e: any) => void;
}) {
  const [slips, setSlips] = useState<any[] | null>(null);
  useEffect(() => {
    setSlips(null);
    if (!e || !canPay) return;
    apiFetch(`/api/payslips?employeeId=${e.id}&limit=6`).then((r) => setSlips(r.payslips)).catch(() => setSlips([]));
  }, [e, canPay]);
  if (!e) return null;
  const primes = ["sursalaire", "prime_rentabilite", "prime_diplome", "prime_logement", "indemnite_conges", "autres_gains"].reduce((s, k) => s + (+e[k] || 0), 0);
  const indem = (+e.indem_transport || 0) + (+e.indem_representation || 0);
  return (
    <Drawer open onClose={onClose}
      title={<span className="flex items-center gap-2">{e.nom} {e.prenom}</span>}
      subtitle={<span className="flex flex-wrap items-center gap-1.5">{e.poste || "Poste non renseigné"}{e.departement && <span className="text-slate-400">· {e.departement}</span>}</span>}
      footer={editable ? <>
        <Button variant="secondary" icon={<Trash2 className="h-4 w-4" />} className="!flex-none text-red-600" onClick={() => onDelete(e)} aria-label="Supprimer">Supprimer</Button>
        <Button icon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(e)}>Modifier la fiche</Button>
      </> : undefined}>
      <div className="flex items-center gap-4">
        <Avatar e={e} size="lg" />
        <div className="flex flex-wrap gap-1.5">
          <Status tone={e.statut === "actif" ? "green" : "gray"}>{e.statut === "actif" ? "Actif" : "Sorti"}</Status>
          <Badge tone="ink">{CONTRAT[e.type_contrat as keyof typeof CONTRAT]}</Badge>
          {e.personnel === "non_national" && <Badge tone="blue">Non national</Badge>}
          {isDemo(e) && <Badge tone="orange" title="Salarié fictif créé pour une démonstration">Démo</Badge>}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--line)]">
        <div className="bg-white p-3"><p className="text-xs text-slate-500">Salaire de base</p><p className="num mt-1 text-lg font-semibold text-ink-900">{num(e.salaire_base)}<span className="cur">FCFA</span></p></div>
        <div className="bg-white p-3"><p className="text-xs text-slate-500">Primes fixes</p><p className="num mt-1 text-lg font-semibold text-ink-900">{num(primes)}<span className="cur">FCFA</span></p>{indem > 0 && <p className="text-[11px] text-slate-400">+ {num(indem)} d'indemnités</p>}</div>
      </div>

      <h3 className="mt-6 text-xs font-medium uppercase tracking-[0.08em] text-slate-400">Identification</h3>
      <Dl className="mt-1" items={[
        ["Matricule", <span key="m" className="font-mono text-[13px]">{e.matricule}</span>],
        ["N° CNSS", e.numero_cnss || "—"],
        ["Embauche", fmtDate(e.date_embauche)],
        ["Ancienneté", anciennete(e)],
        ["Situation", `${SITUATION[e.situation as keyof typeof SITUATION]} · ${e.enfants} enfant(s)`],
        ["Banque", e.banque || "—"],
      ]} />

      {(e.telephone || e.email) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {e.telephone && <a href={`tel:${e.telephone}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--line)] px-3 text-sm text-slate-700 hover:bg-slate-50"><Phone className="h-4 w-4 text-slate-400" />{e.telephone}</a>}
          {e.email && <a href={`mailto:${e.email}`} className="inline-flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-[var(--line)] px-3 text-sm text-slate-700 hover:bg-slate-50"><Mail className="h-4 w-4 shrink-0 text-slate-400" /><span className="truncate">{e.email}</span></a>}
        </div>
      )}

      {canPay && (
        <>
          <h3 className="mt-6 text-xs font-medium uppercase tracking-[0.08em] text-slate-400">Derniers bulletins</h3>
          {slips === null ? <p className="py-4 text-sm text-slate-400">Chargement…</p> : !slips.length ? <p className="py-4 text-sm text-slate-500">Aucun bulletin pour ce salarié.</p> : (
            <ul className="mt-1 divide-y divide-[var(--line-soft)]">
              {slips.map((p) => (
                <li key={p.id}>
                  <Link href={`/bulletins/${p.id}`} className="flex items-center gap-3 py-2.5 text-sm hover:bg-slate-50/60">
                    <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="flex-1 text-slate-700">{periodLabel(p.annee, p.mois)}</span>
                    <span className="num font-medium text-ink-900">{num(p.net)}<span className="cur">net</span></span>
                    <ChevronRight className="h-4 w-4 text-slate-300" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Drawer>
  );
}

