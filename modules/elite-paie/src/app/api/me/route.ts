import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, q1, tx, uid } from "@/server/db";
import { HttpError, audit, getCtx, hashPassword, passwordProblems, verifyPassword } from "@/server/auth";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const c = await getCtx();
  if (!c) throw new HttpError(401, "Non connecté.");
  const companies = await q(
    `SELECT c.id, c.raison_sociale, m.role FROM memberships m JOIN companies c ON c.id=m.company_id
     WHERE m.user_id=$1 ORDER BY c.raison_sociale`, [c.user.id]);
  const { settings, ...company } = c.company || {};
  return json({ user: c.user, company: c.company ? { ...company, settings } : null, role: c.role, isOwner: c.isOwner, perms: c.perms, plan: c.plan, companies });
});

/** Actions sur le compte : changer d'entreprise, créer une entreprise, modifier profil/mot de passe. */
export const POST = api(async (req: Request) => {
  const c = await getCtx();
  if (!c) throw new HttpError(401, "Non connecté.");
  const d = await body<any>(req);
  if (d.action === "switch") {
    const m = await q1("SELECT 1 FROM memberships WHERE user_id=$1 AND company_id=$2", [c.user.id, String(d.companyId)]);
    if (!m) throw new HttpError(403, "Accès refusé à cette entreprise.");
    await q("UPDATE sessions SET company_id=$1 WHERE token_hash=$2", [d.companyId, c.tokenHash]);
    return json({ ok: true });
  }
  if (d.action === "createCompany") {
    const name = z.string().trim().min(2).max(200).parse(d.raisonSociale);
    const id = uid();
    const renew = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
    await tx(async (t) => {
      await t.query("INSERT INTO companies (id,raison_sociale,plan,plan_renouvellement) VALUES ($1,$2,'business',$3)", [id, name, renew]);
      await t.query("INSERT INTO memberships (id,company_id,user_id,role,is_owner) VALUES ($1,$2,$3,'admin',true)", [uid(), id, c.user.id]);
      await t.query("UPDATE sessions SET company_id=$1 WHERE token_hash=$2", [id, c.tokenHash]);
    });
    await audit(id, c.user.id, "Création de l'entreprise", name);
    return json({ ok: true, id });
  }
  if (d.action === "profile") {
    const name = z.string().trim().min(2).max(120).parse(d.name);
    await q("UPDATE users SET name=$2 WHERE id=$1", [c.user.id, name]);
    return json({ ok: true });
  }
  if (d.action === "password") {
    const u = await q1<any>("SELECT password_hash FROM users WHERE id=$1", [c.user.id]);
    if (!u || !(await verifyPassword(String(d.current || ""), u.password_hash))) throw new HttpError(400, "Mot de passe actuel incorrect.");
    const pb = passwordProblems(d.next);
    if (pb) throw new HttpError(400, pb);
    await q("UPDATE users SET password_hash=$2 WHERE id=$1", [c.user.id, await hashPassword(d.next)]);
    await q("DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2", [c.user.id, c.tokenHash]);
    await audit(c.company?.id ?? null, c.user.id, "Changement de mot de passe");
    return json({ ok: true });
  }
  throw new HttpError(400, "Action inconnue.");
});
