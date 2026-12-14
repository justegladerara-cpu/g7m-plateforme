import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, q1, uid } from "@/server/db";
import { HttpError, audit, randomToken, requireCtx, sha256 } from "@/server/auth";
import { creerLienReinitialisation } from "@/server/reset";
import { ADMIN_ONLY, ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, PLANS, Permission, ROLES, Role } from "@/lib/permissions";

export const dynamic = "force-dynamic";
const roleEnum = z.enum(Object.keys(ROLES) as [Role, ...Role[]]);

export const GET = api(async () => {
  const c = await requireCtx("team.manage");
  const members = await q(
    `SELECT m.id, m.role, m.is_owner, m.created_at, u.email, u.name, u.id AS user_id FROM memberships m
     JOIN users u ON u.id=m.user_id WHERE m.company_id=$1 ORDER BY m.is_owner DESC, u.name`, [c.company.id]);
  const invitations = await q(
    `SELECT id, email, role, status, created_at, expires_at FROM invitations WHERE company_id=$1 AND status='invite' ORDER BY created_at DESC`, [c.company.id]);
  const overrides = c.company.settings?.rolePermissions || {};
  const matrix: Record<string, Permission[]> = {};
  for (const r of Object.keys(ROLES) as Role[]) matrix[r] = r === "admin" ? ALL_PERMISSIONS : (overrides[r] ?? DEFAULT_ROLE_PERMISSIONS[r]);
  return json({ members, invitations, matrix, limit: PLANS[c.plan].membres === Infinity ? null : PLANS[c.plan].membres, me: c.user.id });
});

export const POST = api(async (req: Request) => {
  const c = await requireCtx("team.manage");
  const d = await body<any>(req);
  const id = c.company.id;
  if (d.action === "invite") {
    const email = z.string().trim().toLowerCase().email("email invalide").parse(d.email);
    const role = roleEnum.parse(d.role);
    const max = PLANS[c.plan].membres;
    const [{ n }] = await q<any>(
      `SELECT ((SELECT count(*) FROM memberships WHERE company_id=$1 AND is_owner=false) +
               (SELECT count(*) FROM invitations WHERE company_id=$1 AND status='invite' AND expires_at>now()))::int AS n`, [id]);
    if (n >= max) throw new HttpError(403, `Limite du plan ${PLANS[c.plan].label} : ${max} membres invités maximum.`);
    if (await q1("SELECT 1 FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.company_id=$1 AND u.email=$2", [id, email]))
      throw new HttpError(409, "Cette personne est déjà membre de l'équipe.");
    await q("UPDATE invitations SET status='annule' WHERE company_id=$1 AND email=$2 AND status='invite'", [id, email]);
    const token = randomToken();
    await q(
      `INSERT INTO invitations (id,company_id,email,role,token_hash,invited_by,expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [uid(), id, email, role, sha256(token), c.user.id, new Date(Date.now() + 7 * 86400000).toISOString()]);
    await audit(id, c.user.id, "Invitation envoyée", `${email} (${ROLES[role]})`);
    return json({ ok: true, link: `/invitation/${token}` });
  }
  if (d.action === "role") {
    const role = roleEnum.parse(d.role);
    const m = await q1<any>("SELECT * FROM memberships WHERE company_id=$1 AND id=$2", [id, String(d.memberId)]);
    if (!m) throw new HttpError(404, "Membre introuvable.");
    if (m.is_owner) throw new HttpError(400, "Le rôle du propriétaire ne peut pas être modifié.");
    await q("UPDATE memberships SET role=$3 WHERE company_id=$1 AND id=$2", [id, m.id, role]);
    await audit(id, c.user.id, "Rôle modifié", ROLES[role]);
    return json({ ok: true });
  }
  if (d.action === "remove") {
    const m = await q1<any>("SELECT * FROM memberships WHERE company_id=$1 AND id=$2", [id, String(d.memberId)]);
    if (!m) throw new HttpError(404, "Membre introuvable.");
    if (m.is_owner || m.user_id === c.user.id) throw new HttpError(400, "Impossible de retirer ce membre.");
    await q("DELETE FROM memberships WHERE id=$1", [m.id]);
    await q("UPDATE sessions SET company_id=NULL WHERE user_id=$1 AND company_id=$2", [m.user_id, id]);
    await audit(id, c.user.id, "Membre retiré");
    return json({ ok: true });
  }
  if (d.action === "resetLink") {
    // Lien de réinitialisation pour un collaborateur qui a perdu son mot de passe.
    // Refusé si la personne appartient aussi à une autre entreprise : un administrateur ne doit pas pouvoir prendre la main sur un compte qu'il ne gère pas seul.
    const m = await q1<any>("SELECT m.*, u.email FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.company_id=$1 AND m.id=$2", [id, String(d.memberId)]);
    if (!m) throw new HttpError(404, "Membre introuvable.");
    if (m.is_owner || m.user_id === c.user.id) throw new HttpError(400, "Utilisez « Mot de passe oublié » pour votre propre compte.");
    if (await q1("SELECT 1 FROM memberships WHERE user_id=$1 AND company_id<>$2", [m.user_id, id]))
      throw new HttpError(403, "Ce compte est aussi rattaché à une autre entreprise : la personne doit utiliser « Mot de passe oublié ».");
    const { url, minutes } = await creerLienReinitialisation(m.user_id, new URL(req.url).origin);
    await audit(id, c.user.id, "Lien de réinitialisation généré", m.email);
    return json({ ok: true, url, minutes });
  }
  if (d.action === "revoke") {
    await q("UPDATE invitations SET status='annule' WHERE company_id=$1 AND id=$2", [id, String(d.invitationId)]);
    return json({ ok: true });
  }
  if (d.action === "permissions") {
    const role = roleEnum.parse(d.role);
    if (role === "admin") throw new HttpError(400, "L'administrateur a toujours tous les droits.");
    const perms = z.array(z.enum(ALL_PERMISSIONS as [Permission, ...Permission[]])).parse(d.permissions).filter((p) => !ADMIN_ONLY.includes(p));
    const settings = { ...(c.company.settings || {}) };
    settings.rolePermissions = { ...(settings.rolePermissions || {}), [role]: perms };
    if (d.reset) delete settings.rolePermissions[role];
    await q("UPDATE companies SET settings=$2 WHERE id=$1", [id, JSON.stringify(settings)]);
    await audit(id, c.user.id, "Permissions modifiées", ROLES[role]);
    return json({ ok: true });
  }
  throw new HttpError(400, "Action inconnue.");
});
