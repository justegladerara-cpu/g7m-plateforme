import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, q1 } from "@/server/db";
import { HttpError, audit, createSession, verifyPassword } from "@/server/auth";

const schema = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200) });

export const POST = api(async (req: Request) => {
  const d = schema.parse(await body(req));
  const u = await q1<any>("SELECT * FROM users WHERE email=$1", [d.email]);
  if (u?.locked_until && new Date(u.locked_until) > new Date())
    throw new HttpError(429, "Trop de tentatives. Réessayez dans quelques minutes.");
  if (!u || !(await verifyPassword(d.password, u.password_hash))) {
    if (u) {
      const f = u.failed_logins + 1;
      await q("UPDATE users SET failed_logins=$2, locked_until=$3 WHERE id=$1", [
        u.id, f >= 5 ? 0 : f, f >= 5 ? new Date(Date.now() + 10 * 60000).toISOString() : null,
      ]);
    }
    throw new HttpError(401, "Email ou mot de passe incorrect.");
  }
  await q("UPDATE users SET failed_logins=0, locked_until=NULL WHERE id=$1", [u.id]);
  const m = await q1<any>("SELECT company_id FROM memberships WHERE user_id=$1 ORDER BY created_at LIMIT 1", [u.id]);
  await createSession(u.id, m?.company_id ?? null);
  await audit(m?.company_id ?? null, u.id, "Connexion", u.email);
  return json({ ok: true });
});
