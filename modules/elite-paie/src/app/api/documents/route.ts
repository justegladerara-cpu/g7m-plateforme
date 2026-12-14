import { z } from "zod";
import { api, json } from "@/server/api";
import { q, q1, uid } from "@/server/db";
import { HttpError, audit, randomToken, requireCtx, sha256 } from "@/server/auth";
import { loadEmployee } from "@/server/employees";
import { removeDocumentFiles, sniffMime, storeEncrypted } from "@/server/vault";
import { DOC_TYPES } from "@/lib/hr";

export const dynamic = "force-dynamic";
const MAX = 10 * 1024 * 1024;

export const GET = api(async () => {
  const c = await requireCtx("documents.view");
  const rows = await q(
    `SELECT d.id, d.employee_id, d.type, d.nom, d.version, d.date_expiration, d.filename, d.mime, d.size, d.created_at,
            e.nom AS enom, e.prenom, e.matricule
     FROM documents d JOIN employees e ON e.id=d.employee_id WHERE d.company_id=$1 ORDER BY e.nom, d.type, d.version DESC`, [c.company.id]);
  return json({ documents: rows });
});

/** Dépôt (multipart) : employee_id, type, nom, date_expiration, file. Même employé + même type => nouvelle version. */
export const POST = api(async (req: Request) => {
  const c = await requireCtx("documents.edit");
  const fd = await req.formData().catch(() => { throw new HttpError(400, "Formulaire invalide."); });
  const file = fd.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Fichier manquant.");
  if (file.size > MAX) throw new HttpError(400, "Fichier trop lourd : 10 Mo maximum.");
  const meta = z.object({
    employee_id: z.string().min(1, "employé obligatoire"),
    type: z.enum(Object.keys(DOC_TYPES) as [string, ...string[]]),
    nom: z.string().trim().min(1, "nom obligatoire").max(150),
    date_expiration: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().or(z.literal("").transform(() => null)),
  }).parse({
    employee_id: fd.get("employee_id"), type: fd.get("type"), nom: fd.get("nom"), date_expiration: fd.get("date_expiration") ?? "",
  });
  const e = await loadEmployee(c.company.id, meta.employee_id);
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(buf);
  if (!mime || mime === "image/webp") throw new HttpError(400, "Formats acceptés : PDF, JPG, PNG.");
  const prev = await q1<any>("SELECT max(version)::int AS v FROM documents WHERE company_id=$1 AND employee_id=$2 AND type=$3", [c.company.id, e.id, meta.type]);
  const version = (prev?.v || 0) + 1;
  const id = uid(), key = uid();
  await storeEncrypted(key, buf);
  const filename = file.name.replace(/[^\w.\- ()À-ÿ]/g, "_").slice(0, 150) || "document";
  await q(
    `INSERT INTO documents (id,company_id,employee_id,type,nom,version,date_expiration,filename,mime,size,storage_key,uploaded_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [id, c.company.id, e.id, meta.type, meta.nom, version, meta.date_expiration, filename, mime, buf.length, key, c.user.id]);
  await audit(c.company.id, c.user.id, "Document déposé", `${meta.nom} v${version} — ${e.prenom} ${e.nom}`);
  return json({ id, version }, 201);
});

/** POST ?link=id : lien de téléchargement temporaire (1 h). */
export const PUT = api(async (req: Request) => {
  const c = await requireCtx("documents.view");
  const id = new URL(req.url).searchParams.get("id");
  const d = await q1<any>("SELECT id FROM documents WHERE company_id=$1 AND id=$2", [c.company.id, id]);
  if (!d) throw new HttpError(404, "Document introuvable.");
  const token = randomToken();
  await q("DELETE FROM download_tokens WHERE expires_at < now()");
  await q("INSERT INTO download_tokens (token_hash, document_id, user_id, expires_at) VALUES ($1,$2,$3,$4)",
    [sha256(token), d.id, c.user.id, new Date(Date.now() + 3600000).toISOString()]);
  return json({ url: `/api/files/${token}` });
});

export const DELETE = api(async (req: Request) => {
  const c = await requireCtx("documents.edit");
  const id = new URL(req.url).searchParams.get("id");
  const d = await q1<any>("SELECT storage_key, nom, version FROM documents WHERE company_id=$1 AND id=$2", [c.company.id, id]);
  if (!d) throw new HttpError(404, "Document introuvable.");
  await q("DELETE FROM documents WHERE company_id=$1 AND id=$2", [c.company.id, id]);
  await removeDocumentFiles([d.storage_key]);
  await audit(c.company.id, c.user.id, "Document supprimé", `${d.nom} v${d.version}`);
  return json({ ok: true });
});
