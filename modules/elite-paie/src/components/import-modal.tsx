"use client";

import { useRef, useState } from "react";
import { Upload, Download, FileSpreadsheet } from "lucide-react";
import { Alert, Button, Modal, Select, useUi } from "./ui";
import { apiFetch } from "@/lib/client";
import { downloadImportTemplate, readSheet } from "@/lib/excel";
import { num } from "@/lib/company";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

/** Champs cibles et synonymes reconnus automatiquement. */
const TARGETS: { key: string; label: string; req?: boolean; syn: string[] }[] = [
  { key: "nom", label: "Nom", req: true, syn: ["nom", "name", "nomdefamille", "lastname", "nometprenom", "nomprenom", "nomcomplet"] },
  { key: "salaire_base", label: "Salaire de base", req: true, syn: ["salairedebase", "salairebase", "salaire", "base", "basesalary", "sb"] },
  { key: "prenom", label: "Prénom", syn: ["prenom", "prenoms", "firstname"] },
  { key: "matricule", label: "Matricule", syn: ["matricule", "mat", "id", "code"] },
  { key: "poste", label: "Poste", syn: ["poste", "fonction", "emploi", "job"] },
  { key: "departement", label: "Département", syn: ["departement", "service", "direction", "dept"] },
  { key: "type_contrat", label: "Type de contrat", syn: ["typedecontrat", "contrat", "typecontrat"] },
  { key: "date_embauche", label: "Date d'embauche", syn: ["datedembauche", "dateembauche", "embauche", "dateentree", "entree"] },
  { key: "situation", label: "Situation familiale", syn: ["situationfamiliale", "situation", "etatcivil", "statutmatrimonial"] },
  { key: "enfants", label: "Nombre d'enfants", syn: ["nombredenfants", "enfants", "nbenfants", "nbreenfants"] },
  { key: "sursalaire", label: "Sursalaire", syn: ["sursalaire"] },
  { key: "prime_logement", label: "Prime de logement", syn: ["primedelogement", "logement", "primelogement"] },
  { key: "prime_rentabilite", label: "Prime de rentabilité", syn: ["primederentabilite", "rentabilite"] },
  { key: "prime_diplome", label: "Prime de diplôme", syn: ["primedediplome", "diplome"] },
  { key: "indem_transport", label: "Indemnité de transport", syn: ["indemnitedetransport", "transport", "indemtransport"] },
  { key: "indem_representation", label: "Indemnité de représentation", syn: ["indemnitederepresentation", "representation"] },
  { key: "banque", label: "Banque", syn: ["banque", "bank"] },
  { key: "rib", label: "RIB / Compte", syn: ["rib", "compte", "numerodecompte", "iban"] },
  { key: "numero_cnss", label: "Numéro CNSS", syn: ["numerocnss", "cnss", "nocnss", "ncnss"] },
  { key: "personnel", label: "Personnel (National / Non national)", syn: ["personnel", "nationalite", "expatrie"] },
  { key: "telephone", label: "Téléphone", syn: ["telephone", "tel", "phone", "contact"] },
  { key: "email", label: "Email", syn: ["email", "mail", "courriel"] },
];

function toISODate(v: any): string | null {
  if (v === "" || v === null || v === undefined) return null;
  if (v instanceof Date && !isNaN(+v)) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`;
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return s;
}
const toNum = (v: any) => {
  if (typeof v === "number") return v;
  const n = Number(String(v ?? "").replace(/[\s  ]/g, "").replace(/fcfa/i, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export function convertRow(r: Record<string, any>, map: Record<string, string>) {
  const o: Record<string, any> = {};
  for (const t of TARGETS) {
    const col = map[t.key];
    if (!col) continue;
    const v = r[col];
    if (["salaire_base", "sursalaire", "prime_logement", "prime_rentabilite", "prime_diplome", "indem_transport", "indem_representation"].includes(t.key)) o[t.key] = toNum(v);
    else if (t.key === "enfants") o[t.key] = Math.round(toNum(v));
    else if (t.key === "date_embauche") o[t.key] = toISODate(v);
    else if (t.key === "situation") o[t.key] = /mari/i.test(String(v)) ? "marie" : "celibataire";
    else if (t.key === "type_contrat") { const s = String(v).toUpperCase(); o[t.key] = s.includes("CDD") ? "CDD" : s.includes("STAG") ? "STAGE" : "CDI"; }
    else if (t.key === "personnel") o[t.key] = /non|expat|etranger/i.test(norm(String(v))) ? "non_national" : "national";
    else o[t.key] = String(v ?? "").trim();
  }
  if (map.nom && !map.prenom && o.nom && o.nom.includes(" ")) {
    const [n, ...p] = o.nom.split(/\s+/);
    o.nom = n;
    o.prenom = p.join(" ");
  }
  if (!o.prenom) o.prenom = "-";
  return o;
}

export function ImportModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { toast } = useUi();
  const inp = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; headers: string[]; rows: Record<string, any>[] } | null>(null);
  const [map, setMap] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; rejected: { ligne: number; motif: string }[] } | null>(null);
  const [drag, setDrag] = useState(false);

  const reset = () => { setFile(null); setMap({}); setResult(null); };
  const close = () => { reset(); onClose(); };

  const load = async (f: File) => {
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) return toast("error", "Formats acceptés : .xlsx, .xls ou .csv");
    try {
      const { headers, rows } = await readSheet(f);
      if (!rows.length) return toast("error", "Le fichier ne contient aucune ligne.");
      const m: Record<string, string> = {};
      for (const t of TARGETS) {
        const h = headers.find((x) => t.syn.includes(norm(x)));
        if (h) m[t.key] = h;
      }
      setFile({ name: f.name, headers, rows });
      setMap(m);
    } catch {
      toast("error", "Impossible de lire ce fichier.");
    }
  };

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const rows = file.rows.map((r) => convertRow(r, map));
      const res = await apiFetch("/api/employees/import", { body: { rows } });
      setResult(res);
      if (res.imported) { toast("success", `${res.imported} employé(s) importé(s)`); onDone(); }
    } catch (e: any) {
      toast("error", e.message);
    } finally {
      setBusy(false);
    }
  };

  const ready = map.nom && map.salaire_base;
  const preview = file ? file.rows.slice(0, 5).map((r) => convertRow(r, map)) : [];

  return (
    <Modal open={open} onClose={close} title="Importer des employés depuis Excel" size="xl"
      footer={result ? <Button onClick={close}>Terminer</Button> : file ? (
        <><Button variant="secondary" onClick={reset}>Changer de fichier</Button><Button disabled={!ready} loading={busy} onClick={submit}>Confirmer l'import ({file.rows.length} lignes)</Button></>
      ) : <Button variant="secondary" onClick={close}>Annuler</Button>}>
      {result ? (
        <div className="space-y-3">
          <Alert tone={result.imported ? "success" : "warn"}>{result.imported} employé(s) importé(s), {result.rejected.length} ligne(s) rejetée(s).</Alert>
          {result.rejected.length > 0 && (
            <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
              <table className="tbl"><thead><tr><th>Ligne</th><th>Motif du rejet</th></tr></thead>
                <tbody>{result.rejected.map((r) => <tr key={r.ligne}><td>{r.ligne}</td><td>{r.motif}</td></tr>)}</tbody></table>
            </div>
          )}
          <p className="text-xs text-slate-500">Corrigez les lignes rejetées dans votre fichier, puis relancez l'import avec uniquement ces lignes.</p>
        </div>
      ) : !file ? (
        <div className="space-y-4">
          <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) load(f); }}
            onClick={() => inp.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${drag ? "border-brand-500 bg-brand-50" : "border-slate-300 hover:border-brand-400 hover:bg-slate-50"}`}>
            <Upload className="h-10 w-10 text-brand-600" />
            <p className="mt-3 font-semibold text-slate-700">Glissez votre fichier ici ou cliquez pour le sélectionner</p>
            <p className="mt-1 text-sm text-slate-500">.xlsx, .xls ou .csv · colonnes obligatoires : « Nom » et « Salaire de base »</p>
            <input ref={inp} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ""; }} />
          </div>
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={downloadImportTemplate}>Télécharger le modèle Excel</Button>
          <Alert tone="info">Les lignes dont le salaire (base + sursalaire) est inférieur au SMIG ne sont pas importées.</Alert>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-2 text-sm text-slate-600"><FileSpreadsheet className="h-4 w-4 text-brand-600" /> <b>{file.name}</b> · {file.rows.length} ligne(s) · {file.headers.length} colonne(s)</div>
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Correspondance des colonnes</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TARGETS.map((t) => (
                <label key={t.key} className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600">{t.label} {t.req && <span className="text-red-500">*</span>}</span>
                  <Select value={map[t.key] || ""} onChange={(e) => setMap({ ...map, [t.key]: e.target.value })}>
                    <option value="">— Ignorer —</option>
                    {file.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                  </Select>
                </label>
              ))}
            </div>
          </div>
          {!ready && <Alert tone="warn">Associez au minimum les colonnes « Nom » et « Salaire de base ».</Alert>}
          {ready && (
            <div>
              <p className="mb-2 text-sm font-semibold text-slate-700">Aperçu des 5 premiers employés</p>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="tbl">
                  <thead><tr><th>Nom</th><th>Prénom</th><th>Poste</th><th>Contrat</th><th>Embauche</th><th className="r">Salaire de base</th></tr></thead>
                  <tbody>{preview.map((r, i) => <tr key={i}><td>{r.nom}</td><td>{r.prenom}</td><td>{r.poste || "—"}</td><td>{r.type_contrat || "CDI"}</td><td>{r.date_embauche || "—"}</td><td className="r">{num(r.salaire_base)}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
