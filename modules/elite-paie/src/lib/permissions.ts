/** Rôles, permissions et plans. Partagé client/serveur ; l'application des droits est faite côté serveur. */

export const PERMISSIONS = {
  "dashboard.view": "Voir le tableau de bord",
  "company.manage": "Gérer l'entreprise et les paramètres",
  "employees.view": "Voir les employés",
  "employees.edit": "Créer / modifier / supprimer les employés",
  "payroll.view": "Voir les bulletins",
  "payroll.edit": "Calculer et générer les bulletins",
  "history.view": "Consulter l'historique et les récapitulatifs",
  "team.manage": "Gérer l'équipe et les permissions",
  "contracts.view": "Voir les contrats",
  "contracts.edit": "Gérer les contrats",
  "leaves.view": "Voir les congés",
  "leaves.edit": "Saisir et valider les congés",
  "documents.view": "Voir et télécharger les documents",
  "documents.edit": "Déposer et supprimer des documents",
  "declarations.view": "Voir les déclarations",
  "declarations.edit": "Changer le statut des déclarations",
  "accounting.view": "Voir la comptabilisation OHADA",
  "accounting.edit": "Paramétrer les comptes OHADA",
} as const;
export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const ROLES = {
  admin: "Administrateur",
  rh: "Responsable RH",
  comptable: "Comptable",
  dg: "Directeur Général",
  observateur: "Observateur",
} as const;
export type Role = keyof typeof ROLES;

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: "Accès complet : employés, bulletins, RH, déclarations, équipe, paramètres.",
  rh: "Tableau de bord, employés, bulletins, contrats, congés, documents. Pas d'accès aux paramètres ni à l'équipe.",
  comptable: "Bulletins, historique, déclarations et comptabilité. Employés en lecture seule.",
  dg: "Vue dirigeant : tableau de bord, bulletins, déclarations. Lecture uniquement.",
  observateur: "Lecture seule du tableau de bord.",
};

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: ALL_PERMISSIONS,
  rh: [
    "dashboard.view", "employees.view", "employees.edit", "payroll.view", "payroll.edit", "history.view",
    "contracts.view", "contracts.edit", "leaves.view", "leaves.edit", "documents.view", "documents.edit",
  ],
  comptable: [
    "employees.view", "payroll.view", "payroll.edit", "history.view", "declarations.view", "declarations.edit",
    "accounting.view",
  ],
  dg: ["dashboard.view", "payroll.view", "history.view", "declarations.view", "accounting.view"],
  observateur: ["dashboard.view"],
};

/** Permissions toujours réservées à l'administrateur (non délégables). */
export const ADMIN_ONLY: Permission[] = ["team.manage", "company.manage"];

export function permissionsFor(role: Role, overrides?: Partial<Record<Role, Permission[]>> | null): Permission[] {
  if (role === "admin") return ALL_PERMISSIONS;
  const list = overrides?.[role] ?? DEFAULT_ROLE_PERMISSIONS[role] ?? [];
  return list.filter((p) => ALL_PERMISSIONS.includes(p) && !ADMIN_ONLY.includes(p));
}

export const PLANS = {
  starter: { label: "Starter", prix: 12500, employes: 15, membres: 2, modeles: ["essentiel"], rh: false },
  business: { label: "Business", prix: 35000, employes: 50, membres: 5, modeles: ["essentiel", "corporate"], rh: true },
  enterprise: { label: "Enterprise", prix: 65000, employes: 100, membres: Infinity, modeles: ["essentiel", "corporate", "moderne"], rh: true },
} as const;
export type Plan = keyof typeof PLANS;

/** Modules soumis au plan Business ou supérieur. */
export const RH_PERMS: Permission[] = [
  "contracts.view", "contracts.edit", "leaves.view", "leaves.edit", "documents.view", "documents.edit",
  "declarations.view", "declarations.edit", "accounting.view", "accounting.edit",
];

export function planAllows(plan: Plan, perm: Permission): boolean {
  return PLANS[plan]?.rh || !RH_PERMS.includes(perm);
}

export const MODELES = {
  essentiel: "Essentiel — classique, lisible",
  corporate: "Corporate — en-tête sombre, tableau strict",
  moderne: "Moderne — contemporain, cartes colorées",
} as const;
export type Modele = keyof typeof MODELES;
