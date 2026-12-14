import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, q1, tx, uid } from "@/server/db";
import { HttpError, audit, createSession, getCtx, hashPassword, passwordProblems, sha256, verifyPassword } from "@/server/auth";
import { ROLES } from "@/lib/permissions";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ token: string }> };

async function load(token: string) {
  const inv = await q1<any>(
    `SELECT i.*, c.raison_sociale FROM invitations i JOIN companies c ON c.id=i.company_id
     WHERE i.token_hash=$1 AND i.status='invite' AND i.expires_at>now()`, [sha256(token)]);
  if (!inv) throw new HttpError(404, "Invitation invalide ou expirée.");
  return inv;
}

export const GET = api(async (_req: Request, { params }: P) => {
  const inv = await load((await params).token);
  const exists = !!(await q1("SELECT 1 FROM users WHERE email=$1", [inv.email]));
  return json({ email: inv.email, role: ROLES[inv.role as keyof typeof ROLES], entreprise: inv.raison_sociale, exists });
});

/** Acceptation : crée le compte (nom + mot de passe) ou relie un compte existant (mot de passe). */
export const POST = api(async (req: Request, { params }: P) => {
  const inv = await load((await params).token);
  const d = await body<any>(req);
  let user = await q1<any>("SELECT * FROM users WHERE email=$1", [inv.email]);
  if (user) {
    const ctx = await getCtx();
    const ok = ctx?.user.id === user.id || (await verifyPassword(String(d.password || ""), user.password_hash));
    if (!ok) throw new HttpError(401, "Mot de passe incorrect.");
  } else {
    const name = z.string().trim().min(2, "nom obligatoire").max(120).parse(d.name);
    const pb = passwordProblems(d.password);
    if (pb) throw new HttpError(400, pb);
    user = { id: uid() };
    await q("INSERT INTO users (id,email,name,password_hash) VALUES ($1,$2,$3,$4)", [user.id, inv.email, name, await hashPassword(d.password)]);
  }
  await tx(async (t) => {
    await t.query(
      `INSERT INTO memberships (id,company_id,user_id,role) VALUES ($1,$2,$3,$4) ON CONFLICT (company_id,user_id) DO UPDATE SET role=EXCLUDED.role`,
      [uid(), inv.company_id, user.id, inv.role]);
    await t.query("UPDATE invitations SET status='accepte' WHERE id=$1", [inv.id]);
  });
  await createSession(user.id, inv.company_id);
  await audit(inv.company_id, user.id, "Invitation acceptée", inv.email);
  return json({ ok: true });
});
