import "server-only";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { q, q1 } from "./db";
import { Permission, Plan, Role, permissionsFor, planAllows } from "@/lib/permissions";

import { BASE } from "@/lib/base-path";

// Cookie propre à la copie intégrée dans GroupSystem : l'Elite Paie originale (/paie, cookie « ep_session »)
// et G7M ERP (cookie « __Host-g7m ») sont servies sur la même adresse ; chacune garde sa session à part.
export const SESSION_COOKIE = "g7m_paie_session";
const COOKIE_PATH = BASE || "/";
const SESSION_DAYS = 7;

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const randomToken = () => crypto.randomBytes(32).toString("base64url");

export function passwordProblems(pw: string): string | null {
  if (typeof pw !== "string" || pw.length < 12) return "Le mot de passe doit contenir au moins 12 caractères.";
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw)) return "Le mot de passe doit contenir des majuscules et des minuscules.";
  if (!/[0-9]/.test(pw)) return "Le mot de passe doit contenir au moins un chiffre.";
  if (!/[^A-Za-z0-9]/.test(pw)) return "Le mot de passe doit contenir au moins un caractère spécial.";
  return null;
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export async function createSession(userId: string, companyId: string | null) {
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  await q("INSERT INTO sessions (token_hash, user_id, company_id, expires_at) VALUES ($1,$2,$3,$4)", [
    sha256(token), userId, companyId, expires.toISOString(),
  ]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "1", path: COOKIE_PATH, expires,
  });
}

export async function destroySession() {
  const c = await cookies();
  const t = c.get(SESSION_COOKIE)?.value;
  if (t) await q("DELETE FROM sessions WHERE token_hash=$1", [sha256(t)]);
  c.delete({ name: SESSION_COOKIE, path: COOKIE_PATH });
}

export interface Ctx {
  user: { id: string; email: string; name: string };
  tokenHash: string;
  company: any | null;
  role: Role | null;
  isOwner: boolean;
  perms: Permission[];
  plan: Plan;
}

export async function getCtx(): Promise<Ctx | null> {
  const t = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!t) return null;
  const th = sha256(t);
  const s = await q1<any>(
    `SELECT s.company_id, u.id, u.email, u.name FROM sessions s JOIN users u ON u.id=s.user_id
     WHERE s.token_hash=$1 AND s.expires_at > now()`, [th]);
  if (!s) return null;
  let company: any = null, role: Role | null = null, isOwner = false;
  if (s.company_id) {
    const m = await q1<any>(
      `SELECT m.role, m.is_owner, c.* FROM memberships m JOIN companies c ON c.id=m.company_id
       WHERE m.user_id=$1 AND m.company_id=$2`, [s.id, s.company_id]);
    if (m) {
      role = m.role; isOwner = m.is_owner;
      const { role: _r, is_owner: _o, ...c } = m;
      company = c;
    }
  }
  if (!company) {
    const m = await q1<any>(
      `SELECT m.role, m.is_owner, c.* FROM memberships m JOIN companies c ON c.id=m.company_id
       WHERE m.user_id=$1 ORDER BY m.created_at LIMIT 1`, [s.id]);
    if (m) {
      role = m.role; isOwner = m.is_owner;
      const { role: _r, is_owner: _o, ...c } = m;
      company = c;
      await q("UPDATE sessions SET company_id=$1 WHERE token_hash=$2", [c.id, th]);
    }
  }
  const plan = ((company?.plan as Plan) || "starter") as Plan;
  const perms = role
    ? permissionsFor(role, company?.settings?.rolePermissions).filter((p) => planAllows(plan, p))
    : [];
  return { user: { id: s.id, email: s.email, name: s.name }, tokenHash: th, company, role, isOwner, perms, plan };
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Contexte authentifié avec entreprise active ; vérifie la permission demandée. */
export async function requireCtx(perm?: Permission | Permission[]): Promise<Ctx & { company: any; role: Role }> {
  const c = await getCtx();
  if (!c) throw new HttpError(401, "Session expirée : reconnectez-vous.");
  if (!c.company || !c.role) throw new HttpError(403, "Aucune entreprise active.");
  if (perm) {
    const list = Array.isArray(perm) ? perm : [perm];
    if (!list.some((p) => c.perms.includes(p))) throw new HttpError(403, "Vous n'avez pas les droits pour cette action.");
  }
  return c as Ctx & { company: any; role: Role };
}

export async function audit(companyId: string | null, userId: string | null, action: string, detail = "") {
  await q("INSERT INTO audit_log (company_id, user_id, action, detail) VALUES ($1,$2,$3,$4)", [companyId, userId, action, detail]);
}
