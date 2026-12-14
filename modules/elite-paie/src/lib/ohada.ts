import type { PayResult } from "./payroll/engine";

/** Plan de comptes SYSCOHADA révisé utilisé pour la comptabilisation de la paie (modifiable par entreprise). */
export const DEFAULT_COMPTES = {
  salaires_pn: { compte: "6611", libelle: "Appointements, salaires (personnel national)" },
  salaires_pe: { compte: "6621", libelle: "Appointements, salaires (personnel non national)" },
  primes_pn: { compte: "6612", libelle: "Primes et gratifications (national)" },
  primes_pe: { compte: "6622", libelle: "Primes et gratifications (non national)" },
  conges_pn: { compte: "6613", libelle: "Congés payés (national)" },
  conges_pe: { compte: "6623", libelle: "Congés payés (non national)" },
  logement: { compte: "6631", libelle: "Indemnités de logement" },
  representation: { compte: "6632", libelle: "Indemnités de représentation" },
  transport: { compte: "6634", libelle: "Indemnités de transport" },
  charges_pn: { compte: "6641", libelle: "Charges sociales (personnel national)" },
  charges_pe: { compte: "6642", libelle: "Charges sociales (personnel non national)" },
  tus_charge: { compte: "6413", libelle: "Taxes sur appointements et salaires (TUS)" },
  cnss: { compte: "4311", libelle: "CNSS, cotisations à payer" },
  its: { compte: "4471", libelle: "État, ITS retenu à la source" },
  camu: { compte: "4472", libelle: "État, contribution de solidarité CAMU" },
  tol: { compte: "4473", libelle: "État, TOL retenue" },
  tus: { compte: "4474", libelle: "État, TUS à payer" },
  autres_retenues: { compte: "4381", libelle: "Autres retenues à reverser" },
  autres_patronales: { compte: "4382", libelle: "Autres charges patronales à payer" },
  avances: { compte: "4211", libelle: "Personnel, avances et acomptes" },
  net: { compte: "4221", libelle: "Personnel, rémunérations dues" },
} as const;
export type CompteKey = keyof typeof DEFAULT_COMPTES;
export type Comptes = Record<CompteKey, { compte: string; libelle: string }>;

export function mergeComptes(over?: Partial<Comptes> | null): Comptes {
  const out = {} as Comptes;
  for (const k of Object.keys(DEFAULT_COMPTES) as CompteKey[]) out[k] = { ...DEFAULT_COMPTES[k], ...(over?.[k] || {}) };
  return out;
}

export interface Ecriture {
  compte: string;
  libelle: string;
  debit: number;
  credit: number;
}

const PRIMES = new Set(["ANC", "RENT", "DIPL", "PEXC", "AUTG"]);

/** Écritures de paie d'un bulletin (journal des salaires). Inclut les avances, acomptes et pharmacie (compte 421). */
export function ecrituresBulletin(r: PayResult, nonNational: boolean, comptes: Comptes, libelleTiers = ""): Ecriture[] {
  const sfx = nonNational ? "pe" : "pn";
  const acc = new Map<string, Ecriture>();
  const add = (k: CompteKey, debit: number, credit: number, extra = "") => {
    if (!debit && !credit) return;
    const c = comptes[k];
    const key = `${c.compte}|${debit ? "D" : "C"}|${extra}`;
    const e = acc.get(key) || { compte: c.compte, libelle: c.libelle + (extra ? ` — ${extra}` : ""), debit: 0, credit: 0 };
    e.debit += debit;
    e.credit += credit;
    acc.set(key, e);
  };
  for (const l of r.lignes) {
    if (l.section === "gain") {
      if (l.code === "LOGT") add("logement", l.montant, 0);
      else if (l.code === "ICP") add(`conges_${sfx}` as CompteKey, l.montant, 0);
      else if (PRIMES.has(l.code)) add(`primes_${sfx}` as CompteKey, l.montant, 0);
      else add(`salaires_${sfx}` as CompteKey, l.montant, 0);
    } else if (l.section === "indemnite") {
      add(l.code === "IREP" ? "representation" : "transport", l.montant, 0);
    }
  }
  add(`charges_${sfx}` as CompteKey, r.pension + r.pf + r.at + r.autresPatronales, 0);
  add("tus_charge", r.tus, 0);

  add("cnss", 0, r.cnss + r.pension + r.pf + r.at);
  add("its", 0, r.its);
  add("camu", 0, r.camu);
  add("tol", 0, r.tol);
  add("tus", 0, r.tus);
  add("autres_retenues", 0, r.autresRetenuesSociales);
  add("autres_patronales", 0, r.autresPatronales);
  add("avances", 0, r.avancesAcomptes);
  add("net", 0, r.net, libelleTiers);
  return [...acc.values()].sort((a, b) => (b.debit ? 1 : 0) - (a.debit ? 1 : 0) || a.compte.localeCompare(b.compte));
}

/** Regroupe des écritures par compte et sens (journal mensuel). */
export function centraliser(lignes: Ecriture[]): Ecriture[] {
  const m = new Map<string, Ecriture>();
  for (const e of lignes) {
    const key = `${e.compte}|${e.debit ? "D" : "C"}`;
    const x = m.get(key) || { compte: e.compte, libelle: e.libelle.split(" — ")[0], debit: 0, credit: 0 };
    x.debit += e.debit;
    x.credit += e.credit;
    m.set(key, x);
  }
  return [...m.values()].sort((a, b) => (b.debit ? 1 : 0) - (a.debit ? 1 : 0) || a.compte.localeCompare(b.compte));
}
