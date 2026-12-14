"use client";

import { useEffect, useRef } from "react";
import { withBase } from "./base-path";

/**
 * Actions rapides (menu « Nouveau », recherche) : une page ouvre son formulaire
 * quand on y arrive avec ?action=<clé>, ou quand l'action est déclenchée alors
 * qu'on est déjà sur la page.
 */
export const QUICK_EVENT = "ep:action";

export function triggerQuickAction(path: string, key: string, push: (href: string) => void) {
  if (typeof window !== "undefined" && window.location.pathname === withBase(path)) {
    window.dispatchEvent(new CustomEvent(QUICK_EVENT, { detail: key }));
  } else push(`${path}?action=${key}`);
}

export function useQuickAction(key: string, fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("action") === key) {
      p.delete("action");
      window.history.replaceState(null, "", window.location.pathname + (p.toString() ? `?${p}` : ""));
      // Laisse la page finir son premier rendu avant d'ouvrir le formulaire
      setTimeout(() => ref.current(), 0);
    }
    const h = (e: Event) => { if ((e as CustomEvent).detail === key) ref.current(); };
    window.addEventListener(QUICK_EVENT, h);
    return () => window.removeEventListener(QUICK_EVENT, h);
  }, [key]);
}
