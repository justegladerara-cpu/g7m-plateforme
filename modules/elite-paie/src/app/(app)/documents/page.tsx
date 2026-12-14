"use client";

import { useMemo, useRef, useState } from "react";
import { Plus, FolderLock, Download, Trash2, Upload, FileText, ImageIcon, Lock } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Badge, Button, Card, EmptyState, Field, FilterChip, IconButton, Input, Modal, PageHeader, SearchInput, Select, Spinner, StatCard, StatGrid, Status, Toggle, Toolbar, useLoad, useUi } from "@/components/ui";
import { useQuickAction } from "@/lib/quick-action";
import { withBase } from "@/lib/base-path";
import { apiFetch, fmtDate } from "@/lib/client";
import { DOC_TYPES, alerteDocument, joursRestants } from "@/lib/hr";

export default function Page() {
  return <RequirePerm perm="documents.view"><Documents /></RequirePerm>;
}

function ExpBadge({ date }: { date: string | null }) {
  if (!date) return <Status tone="gray">Sans expiration</Status>;
  const a = alerteDocument(date), j = joursRestants(date)!;
  if (a === "expire") return <Status tone="red">Expiré</Status>;
  if (a === "urgent") return <Status tone="red">Expire dans {j} j</Status>;
  if (a === "proche") return <Status tone="orangeStrong">Expire dans {j} j</Status>;
  if (a === "attention") return <Status tone="orange">Expire dans {j} j</Status>;
  return <Status tone="green">Valide</Status>;
}

function Documents() {
  const { can } = useApp();
  const { toast, confirm } = useUi();
  const { data, loading, error, reload } = useLoad(() => apiFetch("/api/documents"), []);
  const emps = useLoad(() => apiFetch("/api/employees"), []);
  const [form, setForm] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [qs, setQs] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [type, setType] = useState("");
  const inp = useRef<HTMLInputElement>(null);
  const editable = can("documents.edit");

  const docs: any[] = data?.documents || [];
  // Dernière version par employé + type
  const latest = useMemo(() => {
    const seen = new Set<string>();
    return docs.filter((d) => { const k = `${d.employee_id}|${d.type}`; if (seen.has(k)) return false; seen.add(k); return true; });
  }, [docs]);
  const list = (showAll ? docs : latest).filter((d) => (!type || d.type === type) && (!qs || `${d.enom} ${d.prenom} ${d.nom}`.toLowerCase().includes(qs.toLowerCase())));
  const nouveau = () => { setForm({ employee_id: "", type: "cni", nom: "", date_expiration: "" }); setFile(null); };
  useQuickAction("nouveau", () => editable && nouveau());

  const pick = (f: File) => {
    if (!["application/pdf", "image/jpeg", "image/png"].includes(f.type)) return toast("error", "Formats acceptés : PDF, JPG, PNG.");
    if (f.size > 10 * 1024 * 1024) return toast("error", "Fichier trop lourd : 10 Mo maximum.");
    setFile(f);
    if (form && !form.nom) setForm({ ...form, nom: f.name.replace(/\.[^.]+$/, "") });
  };
  const upload = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v ?? "")));
      fd.append("file", file);
      const r = await apiFetch("/api/documents", { form: fd });
      toast("success", `Document enregistré et chiffré (version ${r.version})`);
      setForm(null);
      setFile(null);
      reload();
    } catch (e: any) { toast("error", e.message); } finally { setBusy(false); }
  };
  const download = async (id: string) => {
    try {
      const r = await apiFetch(`/api/documents?id=${id}`, { method: "PUT" });
      window.open(withBase(r.url), "_blank");
    } catch (e: any) { toast("error", e.message); }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const alertes = latest.filter((d) => ["urgent", "expire"].includes(alerteDocument(d.date_expiration))).length;
  const bientot = latest.filter((d) => ["proche", "attention"].includes(alerteDocument(d.date_expiration))).length;

  return (
    <>
      <PageHeader title="Coffre-fort documentaire" subtitle={<span className="flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> Fichiers chiffrés (AES-256) sur ce poste, liens de téléchargement valables 1 heure.</span>}
        actions={editable && <Button icon={<Plus className="h-4 w-4" />} onClick={nouveau}>Déposer un document</Button>} />
      <StatGrid cols={3} className="mb-6">
        <StatCard label="Documents" value={latest.length} sub={`${docs.length} version(s) au total`} />
        <StatCard label="À renouveler sous 60 jours" value={bientot} sub="pièces à faire renouveler" />
        <StatCard label="Urgents ou expirés" value={alertes} sub={alertes ? "à traiter en priorité" : "aucun document expiré"} />
      </StatGrid>
      <Card pad={false}>
        <Toolbar>
          <SearchInput value={qs} onChange={setQs} placeholder="Salarié, nom du document…" className="w-full sm:w-72" />
          <FilterChip label="Type" value={type} onChange={setType} options={Object.entries(DOC_TYPES).map(([v, l]) => ({ value: v, label: l as string }))} />
          <span className="ml-auto"><Toggle checked={showAll} onChange={setShowAll} label="Toutes les versions" /></span>
        </Toolbar>
        {!list.length ? <EmptyState icon={<FolderLock />} title="Aucun document" text="Déposez les pièces d'identité, permis de travail, contrats signés… avec leur date d'expiration." /> : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Salarié</th><th>Document</th><th className="hidden lg:table-cell">Type</th><th>Expiration</th><th>État</th><th className="hidden xl:table-cell">Déposé le</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {list.map((d) => (
                  <tr key={d.id}>
                    <td className="font-medium text-ink-900">{d.enom} {d.prenom}</td>
                    <td><span className="flex items-center gap-2">{d.mime === "application/pdf" ? <FileText className="h-4 w-4 shrink-0 text-slate-400" /> : <ImageIcon className="h-4 w-4 shrink-0 text-slate-400" />}<span className="min-w-0"><span className="block truncate text-slate-700">{d.nom}</span><span className="text-[11px] text-slate-400">v{d.version} · {(d.size / 1024).toFixed(0)} Ko</span></span></span></td>
                    <td className="hidden text-xs lg:table-cell">{DOC_TYPES[d.type as keyof typeof DOC_TYPES]}</td>
                    <td className="num whitespace-nowrap">{fmtDate(d.date_expiration)}</td>
                    <td><ExpBadge date={d.date_expiration} /></td>
                    <td className="num hidden whitespace-nowrap xl:table-cell">{fmtDate(d.created_at)}</td>
                    <td className="whitespace-nowrap text-right">
                      <Button size="sm" variant="ghost" icon={<Download className="h-3.5 w-3.5" />} onClick={() => download(d.id)}>Télécharger</Button>
                      {editable && <IconButton label="Supprimer le document" tone="danger" onClick={async () => {
                        if (await confirm({ title: "Supprimer ce document ?", text: `« ${d.nom} » version ${d.version} sera définitivement effacé du coffre-fort.`, danger: true, confirm: "Supprimer" }))
                          apiFetch(`/api/documents?id=${d.id}`, { method: "DELETE" }).then(() => { toast("success", "Document supprimé"); reload(); }).catch((e) => toast("error", e.message));
                      }}><Trash2 className="h-4 w-4" /></IconButton>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title="Nouveau document"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Annuler</Button><Button loading={busy} disabled={!file || !form?.employee_id || !form?.nom} onClick={upload}>Enregistrer dans le coffre-fort</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employé" required className="sm:col-span-2"><Select value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}><option value="">— Choisir —</option>{(emps.data?.employees || []).map((e: any) => <option key={e.id} value={e.id}>{e.nom} {e.prenom}</option>)}</Select></Field>
            <Field label="Type de document" required><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{Object.entries(DOC_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Date d'expiration" hint="passeport, permis, visa…"><Input type="date" value={form.date_expiration} onChange={(e) => setForm({ ...form, date_expiration: e.target.value })} /></Field>
            <Field label="Nom du fichier" required className="sm:col-span-2"><Input value={form.nom} placeholder="ex. CNI_NomPrenom" onChange={(e) => setForm({ ...form, nom: e.target.value })} /></Field>
            <div className="sm:col-span-2">
              <div onClick={() => inp.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) pick(f); }}
                className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-center hover:border-brand-400 hover:bg-slate-50">
                <Upload className="h-8 w-8 text-brand-600" />
                <p className="mt-2 text-sm font-medium text-slate-700">{file ? file.name : "Glissez le fichier ou cliquez pour le sélectionner"}</p>
                <p className="text-xs text-slate-500">{file ? `${(file.size / 1024).toFixed(0)} Ko` : "PDF, JPG, PNG — 10 Mo maximum"}</p>
              </div>
              <input ref={inp} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ""; }} />
              <p className="mt-2 text-xs text-slate-500">Si un document du même type existe déjà pour cet employé, la version précédente est conservée (v1, v2…).</p>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
