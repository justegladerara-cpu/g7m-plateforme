import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, q1, tx, uid } from "@/server/db";
import { HttpError, audit, createSession, hashPassword, passwordProblems } from "@/server/auth";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().max(200),
  raisonSociale: z.string().trim().min(2).max(200),
  cgu: z.literal(true, { message: "Vous devez accepter les conditions." }),
});

export const POST = api(async (req: Request) => {
  const d = schema.parse(await body(req));
  const pb = passwordProblems(d.password);
  if (pb) throw new HttpError(400, pb);
  if (await q1("SELECT 1 FROM users WHERE email=$1", [d.email])) throw new HttpError(409, "Un compte existe déjà avec cet email.");
  const userId = uid(), companyId = uid();
  const hash = await hashPassword(d.password);
  const renew = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
  await tx(async (t) => {
    await t.query("INSERT INTO users (id,email,name,password_hash) VALUES ($1,$2,$3,$4)", [userId, d.email, d.name, hash]);
    await t.query("INSERT INTO companies (id,raison_sociale,plan,plan_renouvellement) VALUES ($1,$2,'business',$3)", [companyId, d.raisonSociale, renew]);
    await t.query("INSERT INTO memberships (id,company_id,user_id,role,is_owner) VALUES ($1,$2,$3,'admin',true)", [uid(), companyId, userId]);
  });
  await createSession(userId, companyId);
  await audit(companyId, userId, "Création du compte", d.raisonSociale);
  return json({ ok: true });
});

export const dynamic = "force-dynamic";
void q;
