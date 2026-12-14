"use client";

import { BASE, goTo } from "./base-path";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function apiFetch<T = any>(url: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const res = await fetch(url.startsWith("/") ? BASE + url : url, {
    method: opts.method || (opts.body !== undefined || opts.form ? "POST" : "GET"),
    headers: opts.form ? undefined : { "Content-Type": "application/json" },
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    cache: "no-store",
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* réponse vide */
  }
  if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth")) {
    goTo("/connexion");
  }
  if (!res.ok) throw new ApiError(res.status, data?.error || `Erreur ${res.status}`);
  return data as T;
}

export function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}

export const periodLabel = (annee: number, mois: number) =>
  `${["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"][mois - 1]} ${annee}`;

export const fmtDate = (s: string | null | undefined) => {
  if (!s) return "—";
  const d = s.length > 10 ? new Date(s) : new Date(s + "T00:00:00");
  return isNaN(+d) ? "—" : d.toLocaleDateString("fr-FR");
};
