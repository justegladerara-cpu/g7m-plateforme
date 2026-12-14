"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";
import type { Permission, Plan, Role } from "@/lib/permissions";

export interface Me {
  user: { id: string; email: string; name: string };
  company: any;
  role: Role;
  isOwner: boolean;
  perms: Permission[];
  plan: Plan;
  companies: { id: string; raison_sociale: string; role: Role }[];
}

interface Ctx {
  me: Me;
  refresh: () => Promise<void>;
  can: (p: Permission) => boolean;
  annee: number;
  mois: number;
  setPeriod: (annee: number, mois: number) => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ initial, children }: { initial: Me; children: React.ReactNode }) {
  const [me, setMe] = useState<Me>(initial);
  const now = new Date();
  const [period, setP] = useState({ annee: now.getFullYear(), mois: now.getMonth() + 1 });
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem("ep-period") || "null");
      if (s?.annee && s?.mois) setP(s);
    } catch { /* ignore */ }
  }, []);
  const setPeriod = useCallback((annee: number, mois: number) => {
    setP({ annee, mois });
    sessionStorage.setItem("ep-period", JSON.stringify({ annee, mois }));
  }, []);
  const refresh = useCallback(async () => setMe(await apiFetch<Me>("/api/me")), []);
  const can = useCallback((p: Permission) => me.perms.includes(p), [me.perms]);
  return <AppCtx.Provider value={{ me, refresh, can, ...period, setPeriod }}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("AppProvider manquant");
  return c;
}
