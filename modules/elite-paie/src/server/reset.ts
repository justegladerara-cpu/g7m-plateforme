import "server-only";
import { BASE } from "@/lib/base-path";
import fs from "node:fs";
import path from "node:path";
import { q, q1 } from "./db";
import { DATA_DIR, ON_CLOUDFLARE } from "./db";
import { HttpError, hashPassword, passwordProblems, randomToken, sha256 } from "./auth";

const VALIDITE_MIN = 60;
let pret = false;
/** La table est aussi créée par le schéma ; ceci couvre une base ouverte avant sa création. */
async function ensure() {
  if (pret) return;
  await q(`CREATE TABLE IF NOT EXISTS password_resets (
    token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`);
  pret = true;
}

/** Crée un lien de réinitialisation à usage unique, valable une heure. Les anciens liens de l'utilisateur sont annulés. */
export async function creerLienReinitialisation(userId: string, origin: string) {
  await ensure();
  await q("DELETE FROM password_resets WHERE user_id=$1 AND used_at IS NULL", [userId]);
  const token = randomToken();
  await q("INSERT INTO password_resets (token_hash,user_id,expires_at) VALUES ($1,$2,$3)",
    [sha256(token), userId, new Date(Date.now() + VALIDITE_MIN * 60000).toISOString()]);
  return { url: `${origin}${BASE}/reinitialisation/${token}`, minutes: VALIDITE_MIN };
}

/**
 * Aucun serveur d'envoi d'e-mails n'est configuré dans l'installation locale :
 * le message est déposé dans data/boite-envoi (lisible par l'administrateur du poste) et dans le journal du serveur.
 */
export function deposerMessage(destinataire: string, sujet: string, texte: string) {
  // En ligne il n'y a pas de disque : le message n'est visible que dans le journal du Worker (wrangler tail).
  if (ON_CLOUDFLARE) { console.log(`[boite-envoi] ${sujet} → ${destinataire}`); return; }
  const dir = path.join(DATA_DIR, "boite-envoi");
  fs.mkdirSync(dir, { recursive: true });
  const nom = `${new Date().toISOString().replace(/[:.]/g, "-")}-${destinataire.replace(/[^a-z0-9@._-]/gi, "_")}.txt`;
  fs.writeFileSync(path.join(dir, nom), `À : ${destinataire}\nObjet : ${sujet}\n\n${texte}\n`, "utf8");
  console.log(`[boite-envoi] ${sujet} → ${destinataire} (${nom})`);
}

export async function lienValide(token: string) {
  await ensure();
  const r = await q1<any>(
    `SELECT pr.user_id, u.email FROM password_resets pr JOIN users u ON u.id=pr.user_id
     WHERE pr.token_hash=$1 AND pr.used_at IS NULL AND pr.expires_at > now()`, [sha256(token)]);
  if (!r) throw new HttpError(410, "Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.");
  return r as { user_id: string; email: string };
}

/** Change le mot de passe, déverrouille le compte et ferme toutes les sessions ouvertes. */
export async function reinitialiser(token: string, password: string) {
  const r = await lienValide(token);
  const pb = passwordProblems(password);
  if (pb) throw new HttpError(400, pb);
  await q("UPDATE users SET password_hash=$2, failed_logins=0, locked_until=NULL WHERE id=$1", [r.user_id, await hashPassword(password)]);
  await q("UPDATE password_resets SET used_at=now() WHERE token_hash=$1", [sha256(token)]);
  await q("DELETE FROM sessions WHERE user_id=$1", [r.user_id]);
  return r;
}
