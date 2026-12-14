import { q1 } from "@/server/db";
import { getCtx, sha256 } from "@/server/auth";
import { readDecrypted } from "@/server/vault";

export const dynamic = "force-dynamic";

/** Téléchargement via lien temporaire : le lien doit être valide ET la session doit appartenir à l'utilisateur qui l'a demandé. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await getCtx();
  const row = await q1<any>(
    `SELECT d.storage_key, d.mime, d.filename, t.user_id FROM download_tokens t JOIN documents d ON d.id=t.document_id
     WHERE t.token_hash=$1 AND t.expires_at>now()`, [sha256(token)]);
  if (!row || !ctx || ctx.user.id !== row.user_id) return new Response("Lien invalide ou expiré.", { status: 404 });
  const data = await readDecrypted(row.storage_key);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": row.mime,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
