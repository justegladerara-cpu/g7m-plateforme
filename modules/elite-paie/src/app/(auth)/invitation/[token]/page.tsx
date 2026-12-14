"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { Alert, Button, Field, Input, Spinner } from "@/components/ui";
import { AuthTitle, PasswordInput } from "@/components/auth-ui";
import { PasswordRules, PW_RULES } from "@/components/password-rules";
import { apiFetch } from "@/lib/client";
import { goTo } from "@/lib/base-path";

export default function Invitation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [info, setInfo] = useState<any>(null);
  const [err, setErr] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    apiFetch(`/api/invitations/${token}`).then(setInfo).catch((e) => setErr(e.message));
  }, [token]);
  const accept = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await apiFetch(`/api/invitations/${token}`, { body: { name, password } });
      goTo("/");
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  if (!info && !err) return <Spinner compact />;
  if (!info) return (
    <>
      <AuthTitle title="Invitation non valable" />
      <Alert tone="error">{err}</Alert>
      <Link href="/connexion" className="mt-6 inline-block text-sm font-semibold text-brand-700 hover:underline">Aller à la connexion</Link>
    </>
  );
  const ok = info.exists ? password.length > 0 : PW_RULES.every(([, t]) => t(password)) && name.trim().length > 1;
  return (
    <>
      <AuthTitle eyebrow="Invitation" title={`Rejoindre ${info.entreprise}`} />
      <div className="-mt-4 mb-6 flex items-center gap-3 rounded-xl border border-brand-100 bg-brand-50/60 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-brand-700 shadow-sm"><Building2 className="h-5 w-5" /></span>
        <p className="text-sm leading-relaxed text-slate-600">Vous êtes invité(e) en tant que <b className="text-ink-900">{info.role}</b> avec l'adresse <b className="text-ink-900">{info.email}</b>.</p>
      </div>
      <form onSubmit={accept} className="space-y-5">
        {err && <Alert tone="error">{err}</Alert>}
        {!info.exists && <Field label="Nom complet" required><Input required autoFocus value={name} onChange={(e) => setName(e.target.value)} className="text-base sm:text-sm" /></Field>}
        <Field label={info.exists ? "Mot de passe de votre compte existant" : "Choisissez un mot de passe"} required>
          <PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={info.exists ? "current-password" : "new-password"} />
          {!info.exists && <PasswordRules value={password} />}
        </Field>
        <Button type="submit" className="w-full" loading={busy} disabled={!ok}>Accepter l'invitation</Button>
      </form>
    </>
  );
}
