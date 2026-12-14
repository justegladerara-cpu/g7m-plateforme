import { z } from "zod";
import { api, body, json } from "@/server/api";
import { audit } from "@/server/auth";
import { lienValide, reinitialiser } from "@/server/reset";

export const dynamic = "force-dynamic";

/** Vérifie un lien de réinitialisation (GET ?token=) ou enregistre le nouveau mot de passe (POST). */
export const GET = api(async (req: Request) => {
  const token = new URL(req.url).searchParams.get("token") || "";
  const r = await lienValide(token);
  return json({ email: r.email });
});

export const POST = api(async (req: Request) => {
  const d = z.object({ token: z.string().min(10).max(200), password: z.string().max(200) }).parse(await body(req));
  const r = await reinitialiser(d.token, d.password);
  await audit(null, r.user_id, "Mot de passe réinitialisé", r.email);
  return json({ ok: true });
});
