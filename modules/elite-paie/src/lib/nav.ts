import type { Permission } from "./permissions";

/** Ordre des pages : la première accessible devient la page d'accueil du rôle. */
export const HOME_ORDER: [string, Permission][] = [
  ["/tableau-de-bord", "dashboard.view"],
  ["/employes", "employees.view"],
  ["/bulletins", "payroll.view"],
  ["/historique", "history.view"],
  ["/contrats", "contracts.view"],
  ["/conges", "leaves.view"],
  ["/documents", "documents.view"],
  ["/declarations", "declarations.view"],
  ["/comptabilite", "accounting.view"],
  ["/entreprise", "company.manage"],
];

export function homeFor(perms: Permission[]): string {
  for (const [h, p] of HOME_ORDER) if (perms.includes(p)) return h;
  return "/compte";
}
