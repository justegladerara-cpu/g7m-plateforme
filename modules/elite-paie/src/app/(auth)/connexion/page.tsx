"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { AuthTitle, PasswordInput } from "@/components/auth-ui";
import { apiFetch } from "@/lib/client";
import { goTo } from "@/lib/base-path";

export default function Connexion() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await apiFetch("/api/auth/login", { body: { email, password } });
      goTo("/");
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  return (
    <>
      <AuthTitle eyebrow="Espace sécurisé" title="Connexion" text="Accédez à l'espace de paie et de gestion du personnel de votre entreprise." />
      <form onSubmit={submit} className="space-y-5" noValidate={false}>
        {err && <Alert tone="error">{err}</Alert>}
        <Field label="Adresse e-mail professionnelle">
          <Input type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@entreprise.cg" className="text-base sm:text-sm" />
        </Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="pw" className="text-xs font-semibold text-slate-700">Mot de passe</label>
            <Link href="/mot-de-passe-oublie" className="text-xs font-medium text-brand-700 hover:underline">Mot de passe oublié ?</Link>
          </div>
          <PasswordInput id="pw" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" loading={busy} icon={!busy && <ArrowRight className="h-4 w-4" />}>Se connecter</Button>
      </form>
      <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400"><Lock className="h-3.5 w-3.5" />Compte verrouillé 10 minutes après 5 essais infructueux.</p>
      <div className="mt-8 border-t border-slate-100 pt-6 text-center text-sm text-slate-500">
        Nouvelle entreprise ? <Link href="/inscription" className="font-semibold text-brand-700 hover:underline">Créer un espace entreprise</Link>
      </div>
    </>
  );
}
