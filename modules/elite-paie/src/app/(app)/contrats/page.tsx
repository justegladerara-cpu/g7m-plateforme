"use client";

import { useMemo, useState } from "react";
import { Plus, FileSignature, Ban, Trash2, Pencil, Download } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Badge, Button, Card, EmptyState, Field, FilterChip, IconButton, Input, Modal, PageHeader, SearchInput, Segmented, Select, Spinner, StatCard, StatGrid, Status, Textarea, Toggle, Toolbar, useLoad, useUi } from "@/components/ui";
import { useQuickAction } from "@/lib/quick-action";
import { apiFetch, fmtDate } from "@/lib/client";
import { CONTRACT_CATEGORIES, CONTRACT_NATURES, alerteContrat, descriptionEssai, finPeriodeEssai, joursRestants, statutContrat, toISO } from "@/lib/hr";
import { exportXlsx } from "@/lib/excel";

export default function Page() {
  return <RequirePerm perm="contracts.view"><Contrats /></RequirePerm>;
}

const TYPES: Record<string, string> = { CDI: "CDI", CDD: "CDD", STAGE: "Stage" };
const STATUTS: Record<string, [string, any]> = { actif: ["Actif", "green"], termine: ["Terminé", "gray"], resilie: ["Résilié", "red"] };
const EMPTY = { employee_id: "", type: "CDI", nature: "initial", categorie: "ouvrier", date_debut: "", date_fin: "", essai_renouvele: false, notes: "" };

function Contrats() {
  const { can } = useApp();
  const { toast, confirm } = useUi();
  const { data, loading, error, reload } = useLoad(() => apiFetch("/api/contracts"), []);
  const emps = useLoad(() => apiFetch("/api/employees"), []);
  const [form, setForm] = useState<any>(null);
  const [rupture, setRupture] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [filtre, setFiltre] = useState<"actif" | "termine" | "resilie" | "">("actif");
  const [qs, setQs] = useState("");
  const [type, setType] = useState("");
  const editable = can("contracts.edit");

  const rows = useMemo(() => (data?.contracts || []).map((k: any) => ({ ...k, st: statutContrat(k) })), [data]);
  const base = rows.filter((k: any) => (!type || k.type === type) && (!qs.trim() || `${k.nom} ${k.prenom} ${k.matricule} ${k.poste}`.toLowerCase().includes(qs.trim().toLowerCase())));
  const list = base.filter((k: any) => !filtre || k.st === filtre);
  useQuickAction("nouveau", () => editable && setForm({ ...EMPTY }));
  const expiring = rows.filter((k: any) => k.st === "actif" && ["proche", "urgent"].includes(alerteContrat(k.date_fin)));

  const save = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/contracts", { method: form.id ? "PUT" : "POST", body: form });
      toast("success", form.id ? "Contrat modifié" : "Contrat enregistré");
      setForm(null);
      reload();
    } catch (e: any) { toast("error", e.message); } finally { setBusy(false); }
  };
  const resilier = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/contracts", { method: "PUT", body: { id: rupture.id, action: "resilier", date: rupture.date, motif: rupture.motif } });
      toast("success", "Contrat résilié");
      setRupture(null);
      reload();
    } catch (e: any) { toast("error", e.message); } finally { setBusy(false); }
  };
  const essai = form?.date_debut && form.nature === "initial"
    ? finPeriodeEssai(form.date_debut, form.categorie, { type: form.type, dateFin: form.date_fin || null, renouvele: form.essai_renouvele })
    : null;

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const badgeFin = (k: any) => {
    if (!k.date_fin || k.st !== "actif") return null;
    const a = alerteContrat(k.date_fin), j = joursRestants(k.date_fin)!;
    if (a === "urgent") return <Badge tone="red" title={`Fin dans ${j} jour(s)`}>J-{j}</Badge>;
    if (a === "proche") return <Badge tone="orange" title={`Fin dans ${j} jour(s)`}>J-{j}</Badge>;
    return null;
  };

  return (
    <>
      <PageHeader title="Contrats" subtitle="CDI, CDD et stages : création, avenants, renouvellements et ruptures."
        actions={<>
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} disabled={!rows.length} onClick={() => exportXlsx("contrats.xlsx", [{ name: "Contrats", head: ["Matricule", "Employé", "Type", "Nature", "Catégorie", "Début", "Fin", "Fin période d'essai", "Statut", "Notes"], rows: rows.map((k: any) => [k.matricule, `${k.nom} ${k.prenom}`, TYPES[k.type], CONTRACT_NATURES[k.nature as keyof typeof CONTRACT_NATURES], CONTRACT_CATEGORIES[k.categorie as keyof typeof CONTRACT_CATEGORIES], k.date_debut, k.date_fin || "", k.fin_essai || "", STATUTS[k.st][0], k.notes]) }])}>Exporter</Button>
          {editable && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setForm({ ...EMPTY })}>Nouveau contrat</Button>}
        </>} />
      <StatGrid cols={3} className="mb-6">
        <StatCard label="Contrats actifs" value={rows.filter((k: any) => k.st === "actif").length} sub={`${rows.filter((k: any) => k.st === "actif" && k.type === "CDI").length} CDI`} />
        <StatCard label="CDD et stages actifs" value={rows.filter((k: any) => k.st === "actif" && k.type !== "CDI").length} sub="à durée déterminée" />
        <StatCard label="Expirent sous 30 jours" value={expiring.length} sub={expiring.length ? "renouvellement ou fin à préparer" : "aucune échéance proche"} />
      </StatGrid>
      {expiring.length > 0 && <div className="mb-5"><Alert tone="warn">{expiring.map((k: any) => `${TYPES[k.type]} de ${k.prenom} ${k.nom} : fin le ${fmtDate(k.date_fin)}`).join(" · ")}</Alert></div>}
      <Card pad={false}>
        <div className="border-b border-[var(--line-soft)] px-3 py-3 sm:px-4">
          <Segmented label="Statut du contrat" value={filtre} onChange={setFiltre} items={[
            { id: "actif", label: "Actifs", count: base.filter((k: any) => k.st === "actif").length },
            { id: "termine", label: "Terminés", count: base.filter((k: any) => k.st === "termine").length },
            { id: "resilie", label: "Résiliés", count: base.filter((k: any) => k.st === "resilie").length },
            { id: "", label: "Tous", count: base.length },
          ]} />
        </div>
        <Toolbar>
          <SearchInput value={qs} onChange={setQs} placeholder="Salarié, matricule, poste…" className="w-full sm:w-72" />
          <FilterChip label="Type" value={type} onChange={setType} options={Object.entries(TYPES).map(([v, l]) => ({ value: v, label: l }))} />
        </Toolbar>
        {!list.length ? <EmptyState icon={<FileSignature />} title={rows.length ? "Aucun contrat dans cette vue" : "Aucun contrat"} text={rows.length ? "Changez d'onglet ou de filtre." : "Créez le contrat de chaque employé pour suivre les échéances et les périodes d'essai."} /> : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Salarié</th><th>Type</th><th className="hidden lg:table-cell">Nature</th><th className="hidden xl:table-cell">Catégorie</th><th>Début</th><th>Fin</th><th className="hidden md:table-cell">Fin d'essai</th><th>Statut</th>{editable && <th><span className="sr-only">Actions</span></th>}</tr></thead>
              <tbody>
                {list.map((k: any) => (
                  <tr key={k.id}>
                    <td><p className="font-medium text-ink-900">{k.nom} {k.prenom}</p><p className="text-xs text-slate-500">{k.poste}</p></td>
                    <td className="font-medium text-slate-700">{TYPES[k.type]}</td>
                    <td className="hidden lg:table-cell">{CONTRACT_NATURES[k.nature as keyof typeof CONTRACT_NATURES]}</td>
                    <td className="hidden text-xs xl:table-cell">{CONTRACT_CATEGORIES[k.categorie as keyof typeof CONTRACT_CATEGORIES]}</td>
                    <td className="num whitespace-nowrap">{fmtDate(k.date_debut)}</td>
                    <td><span className="num flex items-center gap-1.5 whitespace-nowrap">{fmtDate(k.date_fin)} {badgeFin(k)}</span></td>
                    <td className="num hidden whitespace-nowrap md:table-cell">{k.fin_essai ? <span className={joursRestants(k.fin_essai)! >= 0 ? "font-medium text-amber-700" : ""}>{fmtDate(k.fin_essai)}</span> : "—"}</td>
                    <td><Status tone={STATUTS[k.st][1]}>{STATUTS[k.st][0]}</Status></td>
                    {editable && <td className="whitespace-nowrap text-right">
                      <IconButton label="Modifier" onClick={() => setForm({ ...k, date_fin: k.date_fin || "" })}><Pencil className="h-4 w-4" /></IconButton>
                      {k.st === "actif" && <IconButton label="Résilier" onClick={() => setRupture({ id: k.id, date: toISO(new Date()), motif: "" })}><Ban className="h-4 w-4" /></IconButton>}
                      <IconButton label="Supprimer" tone="danger" onClick={async () => {
                        if (await confirm({ title: "Supprimer ce contrat ?", text: "Le contrat sera supprimé de l'historique RH.", danger: true, confirm: "Supprimer" })) {
                          await apiFetch(`/api/contracts?id=${k.id}`, { method: "DELETE" }).then(() => { toast("success", "Contrat supprimé"); reload(); }).catch((e) => toast("error", e.message));
                        }
                      }}><Trash2 className="h-4 w-4" /></IconButton>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Modifier le contrat" : "Nouveau contrat"} size="lg"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Annuler</Button><Button loading={busy} disabled={!form?.employee_id || !form?.date_debut} onClick={save}>Enregistrer</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employé" required className="sm:col-span-2">
              <Select value={form.employee_id} disabled={!!form.id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
                <option value="">— Choisir —</option>
                {(emps.data?.employees || []).map((e: any) => <option key={e.id} value={e.id}>{e.nom} {e.prenom} ({e.matricule})</option>)}
              </Select>
            </Field>
            <Field label="Type de contrat" required><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, categorie: e.target.value === "STAGE" ? "stagiaire" : form.categorie })}><option value="CDI">CDI — durée indéterminée</option><option value="CDD">CDD — durée déterminée</option><option value="STAGE">Stage / apprentissage</option></Select></Field>
            <Field label="Nature du document"><Select value={form.nature} onChange={(e) => setForm({ ...form, nature: e.target.value })}>{Object.entries(CONTRACT_NATURES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Date de début" required><Input type="date" value={form.date_debut} onChange={(e) => setForm({ ...form, date_debut: e.target.value })} /></Field>
            <Field label={`Date de fin${form.type !== "CDI" ? " (obligatoire)" : ""}`} hint={form.type === "CDI" ? "Laissez vide pour un CDI" : undefined}><Input type="date" value={form.date_fin} onChange={(e) => setForm({ ...form, date_fin: e.target.value })} /></Field>
            <Field label="Catégorie" term="categorie"><Select value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value })}>{Object.entries(CONTRACT_CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            {form.nature === "initial" && <div className="flex items-end pb-2"><Toggle checked={form.essai_renouvele} onChange={(v) => setForm({ ...form, essai_renouvele: v })} label="Essai renouvelé (notifié par écrit avant son terme)" /></div>}
            <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            {essai && <div className="sm:col-span-2"><Alert tone="info">
              Fin de la période d'essai : <b>{fmtDate(essai)}</b> ({descriptionEssai(form.categorie, form.type, form.essai_renouvele)}). Une alerte apparaît 15 jours avant.
              Durées par défaut de la convention du Commerce, 6 mois au plus renouvellement compris : ajustez la date si votre convention diffère.
            </Alert></div>}
          </div>
        )}
      </Modal>
      <Modal open={!!rupture} onClose={() => setRupture(null)} title="Résilier le contrat" size="sm"
        footer={<><Button variant="secondary" onClick={() => setRupture(null)}>Annuler</Button><Button variant="danger" loading={busy} onClick={resilier}>Résilier</Button></>}>
        {rupture && <div className="space-y-4">
          <Field label="Date de rupture" required><Input type="date" value={rupture.date} onChange={(e) => setRupture({ ...rupture, date: e.target.value })} /></Field>
          <Field label="Motif"><Textarea value={rupture.motif} onChange={(e) => setRupture({ ...rupture, motif: e.target.value })} /></Field>
        </div>}
      </Modal>
    </>
  );
}
