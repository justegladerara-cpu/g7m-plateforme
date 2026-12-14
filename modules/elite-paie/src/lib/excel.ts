"use client";

import * as XLSX from "xlsx";

/** Export Excel : une ou plusieurs feuilles, en-têtes en gras, largeur auto. */
export function exportXlsx(filename: string, sheets: { name: string; head: string[]; rows: (string | number | null)[][]; foot?: (string | number | null)[] ; title?: string }[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const aoa: any[][] = [];
    if (s.title) aoa.push([s.title], []);
    aoa.push(s.head, ...s.rows);
    if (s.foot) aoa.push(s.foot);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = s.head.map((h, i) => ({
      wch: Math.min(45, Math.max(h.length + 2, ...s.rows.map((r) => String(r[i] ?? "").length + 2))),
    }));
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename.endsWith(".xlsx") ? filename : filename + ".xlsx");
}

/** Lecture d'un fichier .xlsx / .xls / .csv : retourne les lignes sous forme d'objets (1re ligne = en-têtes). */
export async function readSheet(file: File): Promise<{ headers: string[]; rows: Record<string, any>[] }> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: "", raw: true });
  const headers = (XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 })[0] || []).map((h) => String(h ?? "").trim()).filter(Boolean);
  return { headers, rows };
}

/** Modèle d'import à télécharger. */
export function downloadImportTemplate() {
  exportXlsx("modele-import-employes.xlsx", [{
    name: "Employés",
    head: ["Matricule", "Nom", "Prénom", "Poste", "Département", "Type de contrat", "Date d'embauche", "Situation familiale", "Nombre d'enfants", "Salaire de base", "Sursalaire", "Prime de logement", "Indemnité de transport", "Banque", "Numéro CNSS", "Téléphone", "Email"],
    rows: [["EMP0001", "MOUKALA", "Jean", "Comptable", "Finance", "CDI", "2021-03-01", "Marié", 2, 350000, 0, 50000, 25000, "BGFI", "", "", ""]],
  }]);
}
