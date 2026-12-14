"use client";

import { apiFetch } from "./client";
import { payslipsPdf } from "./pdf";
import type { PayslipDoc } from "./payslip-types";
import type { Modele } from "./permissions";

export function openPrint(doc: ReturnType<typeof payslipsPdf>) {
  doc.autoPrint();
  const url = doc.output("bloburl");
  const w = window.open(url as unknown as string, "_blank");
  if (!w) doc.save("bulletins.pdf");
}

export async function fetchPayslip(id: string): Promise<{ p: PayslipDoc & { personnel: string }; logo: string | null; modele: Modele }> {
  const r = await apiFetch(`/api/payslips/${id}`);
  return { p: r.payslip, logo: r.logo, modele: r.modele };
}

/** Tous les bulletins d'un mois en un seul PDF multi-pages. */
export async function monthPdf(annee: number, mois: number, logo: string | null, modele: Modele) {
  const r = await apiFetch(`/api/payslips?annee=${annee}&mois=${mois}&full=1`);
  const list = (r.payslips as any[]).sort((a, b) => `${a.nom}${a.prenom}`.localeCompare(`${b.nom}${b.prenom}`));
  if (!list.length) throw new Error("Aucun bulletin généré pour ce mois.");
  return payslipsPdf(list, logo, modele);
}
