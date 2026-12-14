"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Field, Input, Modal, Toggle, useUi } from "./ui";
import { useApp } from "./app-context";
import { apiFetch } from "@/lib/client";
import { PLANS } from "@/lib/permissions";

/** Fenêtre de génération de salariés fictifs (noms congolais) pour les démonstrations. */
export function FictifsModal({ open, onClose, onDone, actifs }: { open: boolean; onClose: () => void; onDone: () => void; actifs: number }) {
  const { me } = useApp();
  const { toast } = useUi();
  const plan = PLANS[me.plan];
  const place = Math.max(0, plan.employes - actifs);
  const [nombre, setNombre] = useState(5);
  const [contrats, setContrats] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { if (open) { setNombre(Math.min(5, Math.max(1, place))); setErr(""); } }, [open, place]);

  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await apiFetch("/api/employees/fictifs", { body: { nombre, contrats } });
      toast("success", `${r.count} salarié(s) fictif(s) créé(s)${r.contrats ? " avec leur contrat" : ""}`);
      onDone();
      onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Générer des salariés de test" size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={busy} disabled={!place || nombre < 1} onClick={go}>Générer {nombre > 0 ? nombre : ""} salarié(s)</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Crée des salariés <b>fictifs</b> aux noms congolais, avec des postes, salaires, situations familiales, anciennetés et types de contrat variés.
          Idéal pour une démonstration ou pour tester la paie.
        </p>
        {err && <Alert tone="error">{err}</Alert>}
        {!place ? (
          <Alert tone="warn">La limite du plan {plan.label} ({plan.employes} salariés actifs) est atteinte.</Alert>
        ) : (
          <Field label="Nombre de salariés" hint={`Jusqu'à ${Math.min(50, place)} avec votre plan ${plan.label}.`}>
            <Input type="number" min={1} max={Math.min(50, place)} value={nombre} onChange={(e) => setNombre(Math.max(0, Math.min(50, place, Number(e.target.value) || 0)))} />
          </Field>
        )}
        {plan.rh && <Toggle checked={contrats} onChange={setContrats} label="Créer aussi leur contrat (CDI, CDD ou stage)" />}
        <Alert tone="info">Données inventées : noms combinés au hasard, téléphones et n° CNSS factices, e-mails en « @exemple.test ». Supprimez ces salariés avant de saisir vos vraies données.</Alert>
      </div>
    </Modal>
  );
}
