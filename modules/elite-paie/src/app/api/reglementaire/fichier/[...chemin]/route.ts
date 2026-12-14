import path from "node:path";
import fs from "node:fs/promises";
import { api } from "@/server/api";
import { HttpError, requireCtx } from "@/server/auth";
import { DOCUMENTS } from "@/lib/reglementaire/data/documents";
import { ON_CLOUDFLARE } from "@/server/db";

export const dynamic = "force-dynamic";

const ROOT = path.resolve(process.cwd(), "bibliotheque", "pdf");
const AUTORISES = new Set(DOCUMENTS.map((d) => d.fichier));

type P = { params: Promise<{ chemin: string[] }> };

/** Sert un PDF de la bibliothèque locale (liste blanche des documents collectés). */
export const GET = api(async (_req: Request, { params }: P) => {
  await requireCtx();
  const rel = (await params).chemin.map((s) => decodeURIComponent(s)).join("/");
  if (!AUTORISES.has(rel)) throw new HttpError(404, "Document introuvable.");
  const full = path.resolve(ROOT, rel);
  if (!full.startsWith(ROOT + path.sep)) throw new HttpError(400, "Chemin invalide.");
  let data: Uint8Array;
  if (ON_CLOUDFLARE) {
    // En ligne, la bibliothèque PDF locale n'est pas embarquée : on renvoie vers la source d'origine (OARH, UNICONGO).
    const doc = DOCUMENTS.find((d) => d.fichier === rel);
    if (!doc?.url) throw new HttpError(404, "Document introuvable.");
    return Response.redirect(doc.url, 302);
  } else {
    try { data = await fs.readFile(full); } catch { throw new HttpError(404, "Fichier absent de la bibliothèque locale."); }
  }
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(path.basename(full))}`,
      "Cache-Control": "private, max-age=3600",
    },
  });
});
