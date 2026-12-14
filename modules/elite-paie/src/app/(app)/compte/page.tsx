"use client";

import { useState } from "react";
import { Save, KeyRound } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Badge, Button, Card, Field, Input, PageHeader, useUi } from "@/components/ui";
import { PasswordRules } from "@/components/password-rules";
import { apiFetch } from "@/lib/client";
import { ROLES } from "@/lib/permissions";

export default function Compte() {
  const { me, refresh } = useApp();
  const { toast } = useUi();
  const [name, setName] = useState(me.user.name);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const post = async (body: any, msg: string) => {
    setBusy(true);
    try { await apiFetch("/api/me", { body }); toast("success", msg); await refresh(); return true; }
    catch (e: any) { toast("error", e.message); return false; }
    finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Mon compte" subtitle={me.user.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Profil" actions={<Button size="sm" icon={<Save className="h-3.5 w-3.5" />} loading={busy} onClick={() => post({ action: "profile", name }, "Profil mis à jour")}>Enregistrer</Button>}>
          <Field label="Nom complet"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold text-slate-600">Mes accès</p>
            <ul className="space-y-1.5">{me.companies.map((c) => <li key={c.id} className="flex items-center justify-between text-sm"><span>{c.raison_sociale}</span><Badge tone={c.id === me.company.id ? "green" : "gray"}>{ROLES[c.role]}</Badge></li>)}</ul>
          </div>
        </Card>
        <Card title="Changer le mot de passe">
          <div className="space-y-4">
            <Field label="Mot de passe actuel"><Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
            <Field label="Nouveau mot de passe"><Input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /><PasswordRules value={pw.next} /></Field>
            <Field label="Confirmer"><Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
            <Button icon={<KeyRound className="h-4 w-4" />} loading={busy} disabled={!pw.current || pw.next !== pw.confirm || !pw.next}
              onClick={async () => { if (await post({ action: "password", current: pw.current, next: pw.next }, "Mot de passe modifié. Vos autres sessions ont été déconnectées.")) setPw({ current: "", next: "", confirm: "" }); }}>Modifier le mot de passe</Button>
          </div>
        </Card>
      </div>
    </>
  );
}
