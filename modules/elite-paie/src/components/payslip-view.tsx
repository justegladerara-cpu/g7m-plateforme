"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { num } from "@/lib/company";
import { MOIS } from "@/lib/hr";
import { CONTRAT, PayslipDoc, SITUATION } from "@/lib/payslip-types";
import type { Modele } from "@/lib/permissions";
import type { Comptes } from "@/lib/ohada";
import { ecrituresBulletin } from "@/lib/ohada";
import { cx } from "./ui";

const HEAD: Record<Modele, string> = {
  essentiel: "bg-white border-b-4 border-brand-600 text-ink-900",
  corporate: "bg-ink-900 text-white",
  moderne: "bg-gradient-to-r from-brand-50 to-sky-50 text-brand-800 rounded-t-xl",
};

export function PayslipView({ p, logo, modele = "essentiel", comptes, nonNational }: { p: PayslipDoc; logo?: string | null; modele?: Modele; comptes?: Comptes; nonNational?: boolean }) {
  const { employee: e, company: c, result: r, inputs } = p.data;
  const [ohada, setOhada] = useState(false);
  const rows = (section: string) => r.lignes.filter((l) => l.section === section);
  const Line = ({ l, gain }: { l: any; gain: boolean }) => (
    <tr className="border-b border-slate-100">
      <td className="py-1.5 pr-2">{l.libelle}</td>
      <td className="py-1.5 text-right num text-slate-500">{l.base ? num(l.base) : ""}</td>
      <td className="py-1.5 text-center text-slate-500">{l.taux || ""}</td>
      <td className="py-1.5 text-right num">{gain ? num(l.montant) : ""}</td>
      <td className="py-1.5 text-right num">{gain ? "" : num(l.montant)}</td>
    </tr>
  );
  const Sec = ({ label, cls }: { label: string; cls: string }) => (
    <tr><td colSpan={5} className={cx("pt-3 pb-1 text-[11px] font-bold uppercase tracking-wider", cls)}>{label}</td></tr>
  );
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white text-[13px] text-slate-800 shadow-sm">
      <div className={cx("flex flex-wrap items-start justify-between gap-4 p-5", HEAD[modele])}>
        <div className="flex items-start gap-3">
          {logo && <img src={logo} alt="Logo" className="h-14 max-w-[120px] object-contain rounded bg-white p-0.5" />}
          <div>
            <p className="text-base font-bold">{c.raison_sociale}</p>
            <p className="text-xs opacity-80">{[c.adresse, c.ville].filter(Boolean).join(", ")}</p>
            <p className="text-xs opacity-80">{[c.rccm && `RCCM ${c.rccm}`, c.niu && `NIU ${c.niu}`].filter(Boolean).join(" · ")}</p>
            <p className="text-xs opacity-80">{[c.telephone, c.email].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-extrabold tracking-wide">BULLETIN DE PAIE</p>
          <p className="text-xs opacity-80">{MOIS[p.mois - 1]} {p.annee} · N° {p.numero}</p>
          <span className="mt-1 inline-block rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">Barème ITS 2026</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 bg-slate-50 px-5 py-3 text-xs sm:grid-cols-3">
        {[
          ["Salarié", `${e.nom} ${e.prenom}`], ["Matricule", e.matricule], ["Poste", e.poste || "—"],
          ["Contrat", CONTRAT[e.type_contrat] || "—"], ["Embauche", e.date_embauche ? new Date(e.date_embauche + "T00:00:00").toLocaleDateString("fr-FR") : "—"],
          ["Ancienneté", `${e.anciennete ?? 0} an(s) · ${e.tauxAnciennete ?? 0} %`],
          ["Situation", `${SITUATION[e.situation] || "—"} · ${e.enfants} enf. · ${r.nbParts} part(s)`], ["Jours travaillés", inputs.joursPresents],
          ["N° CNSS", e.numero_cnss || "—"],
        ].map(([k, v]) => (
          <div key={k as string}><span className="text-slate-500">{k} : </span><span className="font-semibold">{v}</span></div>
        ))}
      </div>
      <div className="px-5 pb-4">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-300 text-[11px] uppercase text-slate-500">
              <th className="py-2 text-left font-semibold">Rubrique</th><th className="text-right font-semibold">Base</th>
              <th className="text-center font-semibold">Taux</th><th className="text-right font-semibold">Gains</th><th className="text-right font-semibold">Retenues</th>
            </tr>
          </thead>
          <tbody>
            <Sec label="Gains" cls="text-emerald-700" />
            {rows("gain").map((l) => <Line key={l.code} l={l} gain />)}
            <tr className="bg-emerald-50 font-bold"><td className="py-2 pl-2" colSpan={3}>SALAIRE BRUT</td><td className="text-right num">{num(r.brut)}</td><td /></tr>
            <Sec label="Retenues" cls="text-red-700" />
            {rows("retenue").map((l) => <Line key={l.code} l={l} gain={false} />)}
            <tr className="bg-red-50 font-bold"><td className="py-2 pl-2" colSpan={3}>TOTAL RETENUES</td><td /><td className="text-right num">{num(r.totalRetenues)}</td></tr>
            {r.indemnites > 0 && <><Sec label="Indemnités non imposables" cls="text-sky-700" />{rows("indemnite").map((l) => <Line key={l.code} l={l} gain />)}</>}
          </tbody>
        </table>
        <div className="mt-3 flex items-center justify-between rounded-lg border-2 border-brand-600 bg-brand-50 px-4 py-3">
          <span className="font-bold text-brand-800">NET À PAYER</span>
          <span className="text-xl font-extrabold text-brand-800 num">{num(r.net)} FCFA</span>
        </div>
        {r.bonCaisse > 0 && <p className="mt-1 text-xs text-slate-500">dont bon de caisse {num(r.bonCaisse)} FCFA · net à virer {num(r.netAVirer)} FCFA</p>}
        <table className="mt-4 w-full text-xs">
          <thead><tr className="border-b border-amber-300 text-[11px] uppercase text-amber-700"><th className="py-1.5 text-left">Charges patronales</th><th className="text-right">Base</th><th className="text-center">Taux</th><th className="text-right">Montant</th></tr></thead>
          <tbody>
            {rows("patronale").map((l) => (
              <tr key={l.code} className="border-b border-slate-100"><td className="py-1">{l.libelle}</td><td className="text-right num text-slate-500">{l.base ? num(l.base) : ""}</td><td className="text-center text-slate-500">{l.taux}</td><td className="text-right num">{num(l.montant)}</td></tr>
            ))}
            <tr className="bg-amber-50 font-bold"><td className="py-1.5 pl-2" colSpan={3}>COÛT EMPLOYEUR TOTAL</td><td className="text-right num">{num(r.cout)} FCFA</td></tr>
          </tbody>
        </table>
        {r.warnings?.length > 0 && <ul className="mt-3 list-disc pl-5 text-xs text-amber-700">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
        {comptes && (
          <div className="mt-4 rounded-lg border border-slate-200">
            <button onClick={() => setOhada(!ohada)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              {ohada ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />} Comptabilisation OHADA
            </button>
            {ohada && (
              <table className="w-full text-xs">
                <thead><tr className="bg-slate-50 text-slate-500"><th className="px-3 py-1.5 text-left">Compte</th><th className="text-left">Libellé</th><th className="text-right">Débit</th><th className="px-3 text-right">Crédit</th></tr></thead>
                <tbody>
                  {ecrituresBulletin(r, !!nonNational, comptes).map((x, i) => (
                    <tr key={i} className="border-t border-slate-100"><td className="px-3 py-1 font-mono">{x.compte}</td><td>{x.libelle}</td><td className="text-right num">{x.debit ? num(x.debit) : ""}</td><td className="px-3 text-right num">{x.credit ? num(x.credit) : ""}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
        {c.mention_legale && <p className="mt-4 border-t border-slate-100 pt-2 text-[11px] text-slate-500">{c.mention_legale}</p>}
      </div>
    </div>
  );
}
