"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Field, Select } from "./ui";
import { apiFetch } from "@/lib/client";
import { num } from "@/lib/company";

export type ChoixClassification = {
  id: string;
  libelle: string;
  minimum: number | null;
  grille: string | null;
  date_effet: string | null;
  fiabilite: string;
};
export type ChoixConvention = { id: string; nom: string; convention_paie: string | null; classifications: ChoixClassification[] };

let cache: Promise<ChoixConvention[]> | null = null;
export function loadChoix(): Promise<ChoixConvention[]> {
  if (!cache) cache = apiFetch("/api/reglementaire/choix").then((r: any) => r.conventions as ChoixConvention[]).catch((e) => { cache = null; throw e; });
  return cache;
}

/**
 * Rattachement d'un salarié à une classification conventionnelle documentée.
 * Affiche le minimum conventionnel et signale un écart, sans jamais modifier le salaire.
 */
export function ClassificationPicker({ value, onChange, salaire, conventionPaie }: {
  value: string; onChange: (v: string) => void; salaire: number; conventionPaie?: string;
}) {
  const [list, setList] = useState<ChoixConvention[] | null>(null);
  const [err, setErr] = useState("");
  const [conv, setConv] = useState("");
  useEffect(() => { loadChoix().then(setList).catch((e) => setErr(e.message)); }, []);
  useEffect(() => {
    if (!list || conv) return;
    const fromValue = value && list.find((c) => c.classifications.some((k) => k.id === value));
    const fromCompany = conventionPaie && list.find((c) => c.convention_paie === conventionPaie);
    const pick = fromValue || fromCompany;
    if (pick) setConv(pick.id);
  }, [list, value, conventionPaie, conv]);

  const current = useMemo(() => list?.find((c) => c.id === conv) || null, [list, conv]);
  const choix = current?.classifications.find((k) => k.id === value) || null;
  const sousMin = choix && choix.minimum != null && salaire > 0 && salaire < choix.minimum;

  if (err) return <Alert tone="warn">Base réglementaire indisponible : {err}</Alert>;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Convention collective (base réglementaire)">
        <Select value={conv} onChange={(e) => { setConv(e.target.value); onChange(""); }}>
          <option value="">— Non rattaché —</option>
          {list?.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </Select>
      </Field>
      <Field label="Classification conventionnelle" hint={choix ? (choix.minimum != null
        ? <>Minimum conventionnel : <b>{num(choix.minimum)} FCFA</b>{choix.date_effet ? ` (grille du ${choix.date_effet.split("-").reverse().join("/")})` : ""}{choix.fiabilite !== "verifie" ? " · non vérifié" : ""}</>
        : "Montant minimum non retrouvé dans les documents collectés") : "Catégorie / échelon issus du texte de la convention"}>
        <Select value={value} onChange={(e) => onChange(e.target.value)} disabled={!current}>
          <option value="">—</option>
          {current?.classifications.map((k) => <option key={k.id} value={k.id}>{k.libelle}</option>)}
        </Select>
      </Field>
      {sousMin && <div className="sm:col-span-2"><Alert tone="warn">Salaire de base ({num(salaire)} FCFA) inférieur au minimum conventionnel de la classification ({num(choix!.minimum!)} FCFA). Aucune correction automatique : à vérifier et valider manuellement.</Alert></div>}
    </div>
  );
}
