import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q1 } from "@/server/db";
import { audit } from "@/server/auth";
import { creerLienReinitialisation, deposerMessage } from "@/server/reset";

export const dynamic = "force-dynamic";

/** Demande de réinitialisation : réponse identique que le compte existe ou non (pas de fuite d'adresses). */
export const POST = api(async (req: Request) => {
  const d = z.object({ email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200) }).parse(await body(req));
  const u = await q1<any>("SELECT id, email, name FROM users WHERE email=$1", [d.email]);
  if (u) {
    const { url, minutes } = await creerLienReinitialisation(u.id, new URL(req.url).origin);
    deposerMessage(u.email, "GroupSystem · Elite Paie — réinitialisation de votre mot de passe",
      `Bonjour ${u.name || ""},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable ${minutes} minutes, utilisable une seule fois) :\n${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.`);
    await audit(null, u.id, "Demande de réinitialisation du mot de passe", u.email);
  }
  return json({ ok: true });
});
