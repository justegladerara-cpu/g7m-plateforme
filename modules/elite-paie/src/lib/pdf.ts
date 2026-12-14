"use client";

import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { num } from "./company";
import { MOIS } from "./hr";
import { CONTRAT, PayslipDoc, SITUATION } from "./payslip-types";
import type { Modele } from "./permissions";

type RGB = [number, number, number];
const THEMES: Record<Modele, { head: RGB; accent: RGB; soft: RGB; headText: RGB; netFill: RGB }> = {
  // Charte G7M : marine #13305F (19,48,95), orange #F36B12 (243,107,18).
  essentiel: { head: [255, 255, 255], accent: [19, 48, 95], soft: [244, 246, 250], headText: [19, 48, 95], netFill: [243, 107, 18] },
  corporate: { head: [19, 48, 95], accent: [19, 48, 95], soft: [241, 245, 249], headText: [255, 255, 255], netFill: [19, 48, 95] },
  moderne: { head: [255, 243, 234], accent: [28, 63, 120], soft: [244, 246, 250], headText: [19, 48, 95], netFill: [243, 107, 18] },
};

const fmt = (v: number | undefined | null) => (v === undefined || v === null || v === 0 ? "" : num(v));
const fmtDate = (s?: string | null) => (s ? new Date(s + "T00:00:00").toLocaleDateString("fr-FR") : "-");

function imgFormat(dataUrl: string) {
  return dataUrl.startsWith("data:image/png") ? "PNG" : dataUrl.startsWith("data:image/webp") ? "WEBP" : "JPEG";
}

/** Dessine un bulletin sur la page courante du document. */
function drawPayslip(doc: jsPDF, p: PayslipDoc, logo: string | null, modele: Modele) {
  const T = THEMES[modele] || THEMES.essentiel;
  const { employee: e, company: c, result: r, inputs } = p.data;
  const W = 210, M = 12;
  let y = M;

  // En-tête
  doc.setFillColor(...T.head);
  doc.roundedRect(M, y, W - 2 * M, 34, modele === "moderne" ? 3 : 0, modele === "moderne" ? 3 : 0, "F");
  if (modele === "essentiel") {
    doc.setDrawColor(...T.accent);
    doc.setLineWidth(0.8);
    doc.line(M, y + 34, W - M, y + 34);
  }
  let x = M + 4;
  if (logo) {
    try {
      const props = doc.getImageProperties(logo);
      const h = 22, w = Math.min(36, (props.width / props.height) * h);
      doc.addImage(logo, imgFormat(logo), x, y + 6, w, h);
      x += w + 4;
    } catch { /* logo illisible : ignoré */ }
  }
  doc.setTextColor(...T.headText);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(String(c.raison_sociale || ""), x, y + 9);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  const ci = [
    [c.adresse, c.ville].filter(Boolean).join(", "),
    [c.rccm && `RCCM : ${c.rccm}`, c.niu && `NIU : ${c.niu}`].filter(Boolean).join("   "),
    [c.telephone && `Tél. : ${c.telephone}`, c.email].filter(Boolean).join("   "),
    c.convention ? `Convention collective : ${c.convention}` : "",
  ].filter(Boolean);
  ci.forEach((l, i) => doc.text(l, x, y + 14 + i * 4));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("BULLETIN DE PAIE", W - M - 4, y + 10, { align: "right" });
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Période : ${MOIS[p.mois - 1]} ${p.annee}`, W - M - 4, y + 16, { align: "right" });
  doc.text(`N° ${p.numero}`, W - M - 4, y + 21, { align: "right" });
  doc.setFontSize(7);
  doc.setFillColor(...T.accent);
  doc.setTextColor(255, 255, 255);
  doc.roundedRect(W - M - 30, y + 24, 26, 5.5, 1.5, 1.5, "F");
  doc.text("Barème ITS 2026", W - M - 17, y + 27.8, { align: "center" });
  y += 39;

  // Salarié
  doc.setTextColor(30, 41, 59);
  doc.setFillColor(...T.soft);
  doc.roundedRect(M, y, W - 2 * M, 27, 2, 2, "F");
  const info: [string, string][] = [
    ["Salarié", `${e.nom || ""} ${e.prenom || ""}`.trim()],
    ["Matricule", e.matricule || "-"],
    ["Poste", e.poste || "-"],
    ["Département", e.departement || "-"],
    ["Contrat", CONTRAT[e.type_contrat] || e.type_contrat || "-"],
    ["Embauche", fmtDate(e.date_embauche)],
    ["Ancienneté", `${e.anciennete ?? 0} an(s) · prime ${e.tauxAnciennete ?? 0} %`],
    ["Situation", `${SITUATION[e.situation] || "-"} · ${e.enfants || 0} enfant(s) · ${r.nbParts} part(s)`],
    ["N° CNSS", e.numero_cnss || "-"],
    ["Jours travaillés", `${inputs.joursPresents}`],
    ["Banque", e.banque || "-"],
    ["Taux horaire", `${num(r.tauxHoraire)} FCFA`],
  ];
  doc.setFontSize(7.5);
  info.forEach(([k, v], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const cx = M + 4 + col * 62, cy = y + 6 + row * 5.6;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(k, cx, cy);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(String(v).slice(0, 40), cx + 20, cy);
  });
  y += 31;

  // Corps
  const body: any[] = [];
  const sec = (label: string, color: RGB) =>
    body.push([{ content: label, colSpan: 5, styles: { fontStyle: "bold", textColor: color, fillColor: [248, 250, 252], fontSize: 7.5 } }]);
  const total = (label: string, g: string, rr: string, fill: RGB = [241, 245, 249]) =>
    body.push([{ content: label, colSpan: 3, styles: { fontStyle: "bold", fillColor: fill } },
      { content: g, styles: { fontStyle: "bold", halign: "right", fillColor: fill } },
      { content: rr, styles: { fontStyle: "bold", halign: "right", fillColor: fill } }]);
  const row = (l: any, g: boolean) => body.push([l.libelle, fmt(l.base), l.taux || "", g ? num(l.montant) : "", g ? "" : num(l.montant)]);

  sec("GAINS", [4, 120, 87]);
  r.lignes.filter((l) => l.section === "gain").forEach((l) => row(l, true));
  total("SALAIRE BRUT", num(r.brut), "");
  sec("RETENUES", [185, 28, 28]);
  r.lignes.filter((l) => l.section === "retenue").forEach((l) => row(l, false));
  total("TOTAL RETENUES", "", num(r.totalRetenues));
  if (r.indemnites) {
    sec("INDEMNITÉS NON IMPOSABLES", [3, 105, 161]);
    r.lignes.filter((l) => l.section === "indemnite").forEach((l) => row(l, true));
  }
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [["Rubrique", "Base", "Taux", "Gains", "Retenues"]],
    body,
    theme: "grid",
    styles: { fontSize: 7.8, cellPadding: 1.4, lineColor: [226, 232, 240], lineWidth: 0.15, textColor: [30, 41, 59] },
    headStyles: { fillColor: T.accent, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 82 }, 1: { cellWidth: 28, halign: "right" }, 2: { cellWidth: 18, halign: "center" }, 3: { cellWidth: 29, halign: "right" }, 4: { cellWidth: 29, halign: "right" } },
  });
  y = (doc as any).lastAutoTable.finalY + 3;

  // Net à payer
  doc.setFillColor(...T.netFill);
  doc.roundedRect(M, y, W - 2 * M, 12, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("NET À PAYER", M + 5, y + 7.8);
  doc.setFontSize(13);
  doc.text(`${num(r.net)} FCFA`, W - M - 5, y + 8, { align: "right" });
  y += 15;
  if (r.bonCaisse) {
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.text(`dont bon de caisse : ${num(r.bonCaisse)} FCFA — net à virer : ${num(r.netAVirer)} FCFA`, M + 2, y);
    y += 4;
  }

  // Charges patronales
  const pat = r.lignes.filter((l) => l.section === "patronale").map((l) => [l.libelle, fmt(l.base), l.taux || "", num(l.montant)]);
  autoTable(doc, {
    startY: y + 1,
    margin: { left: M, right: M },
    head: [["Charges patronales", "Base", "Taux", "Montant"]],
    body: pat,
    foot: [[{ content: "TOTAL CHARGES PATRONALES", colSpan: 3 }, num(r.patronal)], [{ content: "COÛT EMPLOYEUR TOTAL", colSpan: 3 }, `${num(r.cout)} FCFA`]],
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.3, lineColor: [226, 232, 240], lineWidth: 0.15, textColor: [30, 41, 59] },
    headStyles: { fillColor: [180, 130, 30], textColor: [255, 255, 255] },
    footStyles: { fillColor: [254, 243, 199], textColor: [120, 53, 15], fontStyle: "bold", halign: "right" },
    columnStyles: { 0: { cellWidth: 92 }, 1: { halign: "right" }, 2: { halign: "center" }, 3: { halign: "right" } },
  });
  y = (doc as any).lastAutoTable.finalY + 6;

  // Cumuls ITS + signatures
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(`Revenu annuel imposable estimé : ${num(r.imposableAnnuel)} FCFA · ITS annuel estimé : ${num(r.itsAnnuel)} FCFA`, M, y);
  y += 8;
  if (y < 262) {
    doc.setDrawColor(203, 213, 225);
    doc.rect(M, y, 85, 18);
    doc.rect(W - M - 85, y, 85, 18);
    doc.text("Signature de l'employeur", M + 2, y + 4);
    doc.text("Signature du salarié", W - M - 83, y + 4);
  }
  // Pied
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  if (c.mention_legale) {
    const lines = doc.splitTextToSize(c.mention_legale, W - 2 * M);
    doc.text(lines, M, 284 - lines.length * 3);
  }
  doc.text("Pour vous aider à faire valoir vos droits, conservez ce bulletin de paie sans limitation de durée.", M, 287);
  doc.text("GroupSystem · Elite Paie", W - M, 287, { align: "right" });
}

export function payslipsPdf(list: PayslipDoc[], logo: string | null, modele: Modele): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  list.forEach((p, i) => {
    if (i) doc.addPage();
    drawPayslip(doc, p, logo, modele);
  });
  doc.setProperties({ title: list.length === 1 ? `Bulletin ${list[0].numero}` : "Bulletins de paie", creator: "GroupSystem · Elite Paie" });
  return doc;
}

/** Tableau générique (récapitulatifs, bordereaux, journaux) en PDF paysage. */
export function tablePdf(opts: { title: string; subtitle?: string; company?: string; head: string[]; body: (string | number)[][]; foot?: (string | number)[]; note?: string; landscape?: boolean; numericFrom?: number }): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: opts.landscape === false ? "portrait" : "landscape" });
  const W = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(11, 27, 43);
  doc.text(opts.title, 12, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text([opts.company, opts.subtitle].filter(Boolean).join(" · "), 12, 19);
  doc.text(`Édité le ${new Date().toLocaleDateString("fr-FR")}`, W - 12, 14, { align: "right" });
  const nf = opts.numericFrom ?? 2;
  const colStyles: Record<number, any> = {};
  opts.head.forEach((_, i) => { if (i >= nf) colStyles[i] = { halign: "right" }; });
  const cell = (v: string | number) => (typeof v === "number" ? num(v) : v);
  autoTable(doc, {
    startY: 23,
    margin: { left: 12, right: 12 },
    head: [opts.head],
    body: opts.body.map((r) => r.map(cell)),
    foot: opts.foot ? [opts.foot.map(cell)] : undefined,
    theme: "striped",
    styles: { fontSize: 7.5, cellPadding: 1.5 },
    headStyles: { fillColor: [19, 48, 95] },
    footStyles: { fillColor: [255, 243, 234], textColor: [19, 48, 95], fontStyle: "bold" },
    columnStyles: colStyles,
    didDrawPage: () => {
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      const h = doc.internal.pageSize.getHeight();
      if (opts.note) doc.text(opts.note, 12, h - 6);
      doc.text(`GroupSystem · Elite Paie · page ${doc.getNumberOfPages()}`, W - 12, h - 6, { align: "right" });
    },
  });
  return doc;
}
