"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { AuthTitle, PasswordInput } from "@/components/auth-ui";
import { PasswordRules, PW_RULES } from "@/components/password-rules";
import { apiFetch } from "@/lib/client";
import { goTo } from "@/lib/base-path";

export default function Inscription() {
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "", raisonSociale: "", cgu: false });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const emailKo = !!f.email && !/^\S+@\S+\.\S+$/.test(f.email);
  const confirmKo = !!f.confirm && f.password !== f.confirm;
  const valid = PW_RULES.every(([, t]) => t(f.password)) && f.password === f.confirm && f.cgu && !emailKo && f.name.trim().length > 1 && f.raisonSociale.trim().length > 1;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.password !== f.confirm) return setErr("Les mots de passe ne correspondent pas.");
    setBusy(true);
    setErr("");
    try {
      await apiFetch("/api/auth/register", { body: f });
      goTo("/entreprise");
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  return (
    <>
      <AuthTitle eyebrow="Nouvel espace" title="Créer votre espace entreprise" text="Vous en serez l'administrateur. Vous pourrez ensuite inviter vos collaborateurs avec des rôles adaptés." />
      <form onSubmit={submit} className="space-y-5">
        {err && <Alert tone="error">{err}</Alert>}
        <Field label="Raison sociale" required hint="Telle qu'inscrite au RCCM."><Input required autoFocus value={f.raisonSociale} onChange={set("raisonSociale")} className="text-base sm:text-sm" /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nom complet" required><Input required autoComplete="name" value={f.name} onChange={set("name")} className="text-base sm:text-sm" /></Field>
          <Field label="Adresse e-mail" required error={emailKo ? "Adresse e-mail invalide." : null}><Input type="email" required autoComplete="email" value={f.email} onChange={set("email")} aria-invalid={emailKo} className="text-base sm:text-sm" /></Field>
        </div>
        <Field label="Mot de passe" required>
          <PasswordInput required autoComplete="new-password" value={f.password} onChange={set("password")} />
          <PasswordRules value={f.password} />
        </Field>
        <Field label="Confirmer le mot de passe" required error={confirmKo ? "Les deux mots de passe ne correspondent pas." : null}>
          <PasswordInput required autoComplete="new-password" value={f.confirm} onChange={set("confirm")} aria-invalid={confirmKo} />
        </Field>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[10px] border border-slate-200 p-3 text-sm leading-relaxed text-slate-600 hover:bg-slate-50">
          <input type="checkbox" checked={f.cgu} onChange={set("cgu")} className="mt-0.5 h-5 w-5 shrink-0 accent-g7m-500" />
          J'accepte les conditions d'utilisation et la politique de confidentialité de GroupSystem (module Elite Paie).
        </label>
        <Button type="submit" className="w-full" loading={busy} disabled={!valid}>Créer mon espace</Button>
      </form>
      <div className="mt-8 border-t border-slate-100 pt-6 text-center text-sm text-slate-500">
        Déjà inscrit ? <Link href="/connexion" className="font-semibold text-brand-700 hover:underline">Se connecter</Link>
      </div>
    </>
  );
}
