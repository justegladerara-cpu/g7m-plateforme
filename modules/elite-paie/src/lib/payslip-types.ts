import type { MonthInputs, PayResult } from "./payroll/engine";

export interface PayslipDoc {
  id?: string;
  numero: string;
  annee: number;
  mois: number;
  data: {
    employee: any;
    company: any;
    inputs: MonthInputs;
    result: PayResult;
  };
}

export const SITUATION: Record<string, string> = { celibataire: "Célibataire", marie: "Marié(e)" };
export const CONTRAT: Record<string, string> = { CDI: "CDI", CDD: "CDD", STAGE: "Stage" };
export const PERSONNEL: Record<string, string> = { national: "National", non_national: "Non national" };
