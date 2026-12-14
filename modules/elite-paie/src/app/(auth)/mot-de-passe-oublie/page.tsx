"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { AuthTitle } from "@/components/auth-ui";
import { apiFetch } from "@/lib/client";

export default function MotDePasseOublie() {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await apiFetch("/api/auth/forgot", { body: { email } });
      setEnvoye(true);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  if (envoye) return (
    <div className="text-center">
      <span className="anim-in mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-8 ring-brand-50/60"><MailCheck className="h-8 w-8" /></span>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink-900">Demande enregistrée</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-slate-500">
        Si un compte correspond à <b className="text-slate-700">{email}</b>, un lien de réinitialisation valable une heure lui a été adressé.
      </p>
      <div className="mt-6"><Alert tone="info"><span className="block text-left">Installation locale : les messages sont déposés dans le dossier <b>data\boite-envoi</b> du poste qui héberge Elite Paie. L'administrateur de votre entreprise peut aussi générer un lien depuis <b>Équipe &amp; permissions</b>.</span></Alert></div>
      <Link href="/connexion" className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" />Retour à la connexion</Link>
    </div>
  );
  return (
    <>
      <AuthTitle eyebrow="Accès au compte" title="Mot de passe oublié" text="Indiquez l'adresse e-mail de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe." />
      <form onSubmit={submit} className="space-y-5">
        {err && <Alert tone="error">{err}</Alert>}
        <Field label="Adresse e-mail" required>
          <Input type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@entreprise.cg" className="text-base sm:text-sm" />
        </Field>
        <Button type="submit" className="w-full" loading={busy} disabled={!/^\S+@\S+\.\S+$/.test(email)}>Recevoir le lien</Button>
      </form>
      <Link href="/connexion" className="mt-8 flex items-center justify-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Retour à la connexion</Link>
    </>
  );
}
