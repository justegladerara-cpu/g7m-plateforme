import { PayrollParams, RubriquePerso, defaultBaremeAnciennete, mergeParams } from "./payroll/params";
import { Comptes, mergeComptes } from "./ohada";
import { baremeCongesConvention } from "./conventions";

export function defaultMajorationConges(convention?: string | null): [number, number][] {
  return (baremeCongesConvention(convention)?.paliers || []).map((p) => [p[0], p[1]] as [number, number]);
}

/** Paramètres effectifs à partir d'un objet entreprise ({ settings, convention }). */
export const companySettings = (c: { settings?: any; convention?: string | null } | null | undefined) =>
  resolveSettings(c?.settings, c?.convention);
import type { Permission, Role } from "./permissions";

export interface CompanySettings {
  params?: Partial<PayrollParams>;
  rubriques?: RubriquePerso[];
  baremeAnciennete?: [number, number][];
  majorationConges?: [number, number][];
  dasActive?: boolean;
  comptes?: Partial<Comptes>;
  rolePermissions?: Partial<Record<Role, Permission[]>>;
}

/**
 * Paramètres effectifs d'une entreprise. Sans barème propre enregistré, les barèmes
 * d'ancienneté (prime et congés) suivent la convention collective de l'entreprise.
 */
export function resolveSettings(s: CompanySettings | null | undefined, convention?: string | null) {
  const x = s || {};
  return {
    params: mergeParams(x.params),
    rubriques: Array.isArray(x.rubriques) ? x.rubriques : [],
    baremeAnciennete: Array.isArray(x.baremeAnciennete) ? x.baremeAnciennete : defaultBaremeAnciennete(convention),
    majorationConges: Array.isArray(x.majorationConges) ? x.majorationConges : defaultMajorationConges(convention),
    ancienneteConvention: !Array.isArray(x.baremeAnciennete),
    congesConvention: !Array.isArray(x.majorationConges),
    dasActive: !!x.dasActive,
    comptes: mergeComptes(x.comptes),
  };
}

export const fcfa = (v: number | null | undefined) =>
  `${Math.round(Number(v) || 0).toLocaleString("fr-FR").replace(/[  ]/g, " ")} FCFA`;
export const num = (v: number | null | undefined) =>
  Math.round(Number(v) || 0).toLocaleString("fr-FR").replace(/[  ]/g, " ");
