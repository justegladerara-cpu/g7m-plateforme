"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import { Alert, Button, Field, Spinner } from "@/components/ui";
import { AuthTitle, PasswordInput } from "@/components/auth-ui";
import { PasswordRules, PW_RULES } from "@/components/password-rules";
import { apiFetch } from "@/lib/client";

export default function Reinitialisation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [email, setEmail] = useState<string | null>(null);
  const [lienErr, setLienErr] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [fait, setFait] = useState(false);
  useEffect(() => {
    apiFetch(`/api/auth/reset?token=${encodeURIComponent(token)}`).then((r) => setEmail(r.email)).catch((e) => setLienErr(e.message));
  }, [token]);
  const ok = PW_RULES.every(([, t]) => t(pw)) && pw === pw2;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await apiFetch("/api/auth/reset", { body: { token, password: pw } });
      setFait(true);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  if (lienErr) return (
    <>
      <AuthTitle title="Lien non valable" />
      <Alert tone="error">{lienErr}</Alert>
      <Link href="/mot-de-passe-oublie" className="mt-6 inline-block text-sm font-semibold text-brand-700 hover:underline">Demander un nouveau lien</Link>
    </>
  );
  if (!email) return <Spinner compact />;
  if (fait) return (
    <div className="text-center">
      <span className="anim-in mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60"><CheckCircle2 className="h-8 w-8" /></span>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink-900">Mot de passe modifié</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-slate-500">Toutes les sessions ouvertes ont été fermées. Connectez-vous avec votre nouveau mot de passe.</p>
      <Link href="/connexion" className="mt-8 inline-flex min-h-11 items-center justify-center rounded-[10px] bg-brand-600 px-5 text-sm font-medium text-white hover:bg-brand-700">Se connecter</Link>
    </div>
  );
  return (
    <>
      <AuthTitle eyebrow="Accès au compte" title="Nouveau mot de passe" text={<>Compte <b className="text-slate-700">{email}</b>. Choisissez un mot de passe robuste que vous n'utilisez nulle part ailleurs.</>} />
      <form onSubmit={submit} className="space-y-5">
        {err && <Alert tone="error">{err}</Alert>}
        <Field label="Nouveau mot de passe" required>
          <PasswordInput autoComplete="new-password" required autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
          <PasswordRules value={pw} />
        </Field>
        <Field label="Confirmer le mot de passe" required error={pw2 && pw !== pw2 ? "Les deux mots de passe ne correspondent pas." : null}>
          <PasswordInput autoComplete="new-password" required value={pw2} onChange={(e) => setPw2(e.target.value)} aria-invalid={!!pw2 && pw !== pw2} />
        </Field>
        <Button type="submit" className="w-full" loading={busy} disabled={!ok}>Enregistrer le mot de passe</Button>
      </form>
      <Link href="/connexion" className="mt-8 flex items-center justify-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Retour à la connexion</Link>
    </>
  );
}
