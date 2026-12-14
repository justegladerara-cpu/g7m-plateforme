import "server-only";
import { z } from "zod";

const money = z.coerce.number().min(0).max(1e10).default(0);
const dateStr = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date attendue AAAA-MM-JJ")
  .nullable()
  .optional()
  .or(z.literal("").transform(() => null));
const txt = (max = 200) => z.string().trim().max(max).default("");

export const employeeSchema = z.object({
  matricule: txt(40),
  nom: z.string().trim().min(1, "obligatoire").max(120),
  prenom: z.string().trim().min(1, "obligatoire").max(120),
  sexe: z.enum(["", "M", "F"]).default(""),
  date_naissance: dateStr,
  telephone: txt(40),
  email: txt(200),
  adresse: txt(300),
  poste: txt(),
  departement: txt(),
  personnel: z.enum(["national", "non_national"]).default("national"),
  type_contrat: z.enum(["CDI", "CDD", "STAGE"]).default("CDI"),
  date_embauche: dateStr,
  date_sortie: dateStr,
  statut: z.enum(["actif", "inactif"]).default("actif"),
  situation: z.enum(["celibataire", "marie"]).default("celibataire"),
  enfants: z.coerce.number().int().min(0).max(15).default(0),
  salaire_base: z.coerce.number().min(0).max(1e10),
  sursalaire: money,
  prime_rentabilite: money,
  prime_diplome: money,
  prime_logement: money,
  indemnite_conges: money,
  autres_gains: money,
  indem_transport: money,
  indem_representation: money,
  banque: txt(),
  rib: txt(60),
  numero_cnss: txt(40),
  conges_report: z.coerce.number().min(-365).max(365).default(0),
  base_anciennete: money,
  dernier_conge: dateStr,
  reg_classification_id: txt(80),
});
export type EmployeeInput = z.infer<typeof employeeSchema>;
export const EMPLOYEE_FIELDS = Object.keys(employeeSchema.shape) as (keyof EmployeeInput)[];

const h = z.coerce.number().min(0).max(744).default(0);
export const inputsSchema = z.object({
  joursPresents: z.coerce.number().min(0).max(31),
  hs10: h, hs25: h, hs50: h, hs100: h, heuresDeduites: h,
  acompte: money, avance: money, pharmacie: money, primeExceptionnelle: money, bonCaisse: money,
});

export const periodSchema = z.object({
  annee: z.coerce.number().int().min(2000).max(2100),
  mois: z.coerce.number().int().min(1).max(12),
});

export function parsePeriod(url: string) {
  const u = new URL(url);
  const now = new Date();
  return periodSchema.parse({
    annee: u.searchParams.get("annee") || now.getFullYear(),
    mois: u.searchParams.get("mois") || now.getMonth() + 1,
  });
}
