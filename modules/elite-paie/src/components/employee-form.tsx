"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Field, Input, Modal, MoneyInput, Select, useUi } from "./ui";
import { useApp } from "./app-context";
import { apiFetch } from "@/lib/client";
import { companySettings } from "@/lib/company";
import { anneesService, tauxAnciennete } from "@/lib/payroll/params";
import { num } from "@/lib/company";
import { ClassificationPicker } from "./reg-classification-picker";

export const EMPTY_EMPLOYEE = {
  matricule: "", nom: "", prenom: "", sexe: "", date_naissance: "", telephone: "", email: "", adresse: "",
  poste: "", departement: "", personnel: "national", type_contrat: "CDI", date_embauche: "", date_sortie: "", statut: "actif",
  situation: "celibataire", enfants: 0, salaire_base: 0, sursalaire: 0, prime_rentabilite: 0, prime_diplome: 0,
  prime_logement: 0, indemnite_conges: 0, autres_gains: 0, indem_transport: 0, indem_representation: 0,
  banque: "", rib: "", numero_cnss: "", conges_report: 0, base_anciennete: 0, dernier_conge: "",
  reg_classification_id: "",
};
export type EmployeeForm = typeof EMPTY_EMPLOYEE & { id?: string };

export function EmployeeModal({ open, onClose, initial, onSaved }: { open: boolean; onClose: () => void; initial: EmployeeForm | null; onSaved: () => void }) {
  const { me } = useApp();
  const { toast } = useUi();
  const [f, setF] = useState<EmployeeForm>(EMPTY_EMPLOYEE);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (open) {
      const base = { ...EMPTY_EMPLOYEE, ...(initial || {}) } as any;
      for (const k of Object.keys(base)) if (base[k] === null) base[k] = "";
      setF(base);
      setErr("");
    }
  }, [open, initial]);
  const S = companySettings(me.company);
  const set = <K extends keyof EmployeeForm>(k: K, v: EmployeeForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const txt = (k: keyof EmployeeForm) => ({ value: String(f[k] ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(k, e.target.value as any) });
  const ans = anneesService(f.date_embauche || null, new Date());
  const taux = tauxAnciennete(ans, S.baremeAnciennete);
  const sousSmig = f.salaire_base + f.sursalaire > 0 && f.salaire_base + f.sursalaire < S.params.smig;

  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const { id, ...body } = f;
      const r = await apiFetch(id ? `/api/employees/${id}` : "/api/employees", { method: id ? "PUT" : "POST", body });
      toast("success", id ? "Fiche employé mise à jour" : "Employé ajouté");
      if (r?.warning) toast("warn", r.warning);
      onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const H = ({ children }: { children: React.ReactNode }) => <h4 className="col-span-full mt-2 border-b border-slate-100 pb-1 text-xs font-bold uppercase tracking-wider text-brand-700">{children}</h4>;

  return (
    <Modal open={open} onClose={onClose} title={f.id ? `Modifier — ${f.prenom} ${f.nom}` : "Ajouter un employé"} size="xl"
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={busy} onClick={save} disabled={!f.nom || !f.prenom}>Enregistrer</Button></>}>
      {err && <div className="mb-4"><Alert tone="error">{err}</Alert></div>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <H>Identité</H>
        <Field label="Nom" required><Input {...txt("nom")} autoFocus /></Field>
        <Field label="Prénom(s)" required><Input {...txt("prenom")} /></Field>
        <Field label="Matricule" hint="Laissez vide pour générer automatiquement"><Input {...txt("matricule")} /></Field>
        <Field label="Sexe"><Select {...txt("sexe")}><option value="">—</option><option value="M">Masculin</option><option value="F">Féminin</option></Select></Field>
        <Field label="Date de naissance"><Input type="date" {...txt("date_naissance")} /></Field>
        <Field label="Téléphone"><Input {...txt("telephone")} /></Field>
        <Field label="Email"><Input type="email" {...txt("email")} /></Field>
        <Field label="Adresse"><Input {...txt("adresse")} /></Field>

        <H>Poste et contrat</H>
        <Field label="Poste"><Input {...txt("poste")} placeholder="ex. Comptable" /></Field>
        <Field label="Département"><Input {...txt("departement")} placeholder="ex. Finance" /></Field>
        <Field label="Personnel"><Select {...txt("personnel")}><option value="national">National</option><option value="non_national">Non national (expatrié)</option></Select></Field>
        <Field label="Type de contrat"><Select {...txt("type_contrat")}><option value="CDI">CDI</option><option value="CDD">CDD</option><option value="STAGE">Stage</option></Select></Field>
        <Field label="Date d'embauche" hint={f.date_embauche ? <>Ancienneté : <b>{ans} an(s)</b> · prime <b>{taux} %</b></> : undefined}><Input type="date" {...txt("date_embauche")} /></Field>
        <Field label="Statut"><Select {...txt("statut")}><option value="actif">Actif</option><option value="inactif">Inactif (sorti)</option></Select></Field>
        <Field label="Date de sortie"><Input type="date" {...txt("date_sortie")} /></Field>
        <Field label="Fin du dernier congé annuel" hint="Point de départ de l'acquisition des congés"><Input type="date" {...txt("dernier_conge")} /></Field>
        <Field label="Ajustement de congés (jours)" hint="Reprise de solde ou régularisation (+/−)"><Input type="number" step="0.5" value={f.conges_report} onChange={(e) => set("conges_report", Number(e.target.value))} /></Field>
        <div className="col-span-full"><ClassificationPicker value={f.reg_classification_id} onChange={(v) => set("reg_classification_id", v)} salaire={f.salaire_base} conventionPaie={(me.company as any)?.convention || ""} /></div>

        <H>Situation familiale (quotient ITS)</H>
        <Field label="Situation familiale"><Select {...txt("situation")}><option value="celibataire">Célibataire</option><option value="marie">Marié(e)</option></Select></Field>
        <Field label="Nombre d'enfants à charge"><Input type="number" min={0} max={15} value={f.enfants} onChange={(e) => set("enfants", Math.max(0, Math.min(15, Number(e.target.value))))} /></Field>

        <H>Rémunération fixe mensuelle</H>
        <Field label="Salaire de base" term="base" required hint={`SMIG : ${num(S.params.smig)} FCFA (base + sursalaire)`}><MoneyInput value={f.salaire_base} onChange={(v) => set("salaire_base", v)} /></Field>
        <Field label="Base de la prime d'ancienneté" term="anciennete" hint="À renseigner seulement si votre convention prévoit un autre indice (0 = salaire de base)"><MoneyInput value={f.base_anciennete} onChange={(v) => set("base_anciennete", v)} /></Field>
        <Field label="Sursalaire"><MoneyInput value={f.sursalaire} onChange={(v) => set("sursalaire", v)} /></Field>
        <Field label="Prime de rentabilité"><MoneyInput value={f.prime_rentabilite} onChange={(v) => set("prime_rentabilite", v)} /></Field>
        <Field label="Prime de diplôme"><MoneyInput value={f.prime_diplome} onChange={(v) => set("prime_diplome", v)} /></Field>
        <Field label="Prime de logement" hint="Imposable, entre dans le brut"><MoneyInput value={f.prime_logement} onChange={(v) => set("prime_logement", v)} /></Field>
        <Field label="Indemnité de congés payés"><MoneyInput value={f.indemnite_conges} onChange={(v) => set("indemnite_conges", v)} /></Field>
        <Field label="Autres gains fixes"><MoneyInput value={f.autres_gains} onChange={(v) => set("autres_gains", v)} /></Field>

        <H>Indemnités non imposables et paiement</H>
        <Field label="Indemnité de transport" hint="Ajoutée au net"><MoneyInput value={f.indem_transport} onChange={(v) => set("indem_transport", v)} /></Field>
        <Field label="Indemnité de représentation" hint="Ajoutée au net"><MoneyInput value={f.indem_representation} onChange={(v) => set("indem_representation", v)} /></Field>
        <Field label="Banque"><Input {...txt("banque")} /></Field>
        <Field label="N° de compte / RIB"><Input {...txt("rib")} /></Field>
        <Field label="Numéro CNSS"><Input {...txt("numero_cnss")} /></Field>
      </div>
      {sousSmig && <div className="mt-4"><Alert tone="warn">Le salaire de base + sursalaire est inférieur au SMIG ({num(S.params.smig)} FCFA).</Alert></div>}
    </Modal>
  );
}
