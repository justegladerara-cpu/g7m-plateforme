"use client";

import { useState } from "react";
import { EliteLogo } from "@/components/logo";
import { Button, Field, Input, useUi } from "@/components/ui";
import { apiFetch } from "@/lib/client";
import { goTo } from "@/lib/base-path";

export default function NoCompany({ name }: { name: string }) {
  const [rs, setRs] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useUi();
  const create = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/me", { body: { action: "createCompany", raisonSociale: rs } });
      goTo("/");
    } catch (e: any) {
      toast("error", e.message);
      setBusy(false);
    }
  };
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <EliteLogo />
        <h1 className="mt-6 text-lg font-semibold">Bonjour {name}</h1>
        <p className="mt-1 text-sm text-slate-500">Vous n'êtes rattaché(e) à aucune entreprise. Créez un espace entreprise pour commencer.</p>
        <div className="mt-5 space-y-4">
          <Field label="Raison sociale" required><Input value={rs} onChange={(e) => setRs(e.target.value)} /></Field>
          <Button className="w-full" loading={busy} onClick={create}>Créer un espace entreprise</Button>
          <Button className="w-full" variant="ghost" onClick={async () => { await apiFetch("/api/auth/logout", { body: {} }); goTo("/connexion"); }}>Se déconnecter</Button>
        </div>
      </div>
    </div>
  );
}
