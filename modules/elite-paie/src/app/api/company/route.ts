import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q } from "@/server/db";
import { HttpError, audit, requireCtx } from "@/server/auth";
import { sniffMime } from "@/server/vault";
import { PLANS, Plan, MODELES } from "@/lib/permissions";
import { CONVENTIONS, TUS_REGIMES, normalizeConvention, samePaliers } from "@/lib/conventions";
import { defaultBaremeAnciennete } from "@/lib/payroll/params";
import { defaultMajorationConges } from "@/lib/company";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const c = await requireCtx();
  const stats = await q<any>(
    `SELECT (SELECT count(*)::int FROM employees WHERE company_id=$1 AND statut='actif') AS employes,
            (SELECT count(*)::int FROM memberships WHERE company_id=$1 AND is_owner=false) AS membres,
            (SELECT count(*)::int FROM invitations WHERE company_id=$1 AND status='invite' AND expires_at>now()) AS invitations`,
    [c.company.id]);
  return json({ company: c.company, usage: stats[0] });
});

const t = (max = 200) => z.string().trim().max(max).default("");
const identity = z.object({
  raison_sociale: z.string().trim().min(2, "obligatoire").max(200),
  rccm: t(80), niu: t(80), adresse: t(300), ville: t(100), telephone: t(60), email: t(200),
  convention: z.preprocess((v) => normalizeConvention(String(v ?? "")), z.enum(CONVENTIONS)),
});

const tranche = z.tuple([z.coerce.number().min(0), z.coerce.number().min(0).max(1)]);
const paramsSchema = z.object({
  smig: z.coerce.number().min(0), joursMois: z.coerce.number().min(1).max(31), heuresMois: z.coerce.number().min(1).max(400),
  cnssSal: z.coerce.number().min(0).max(1), plafondCnss: z.coerce.number().min(0), cnssPension: z.coerce.number().min(0).max(1),
  pf: z.coerce.number().min(0).max(1), at: z.coerce.number().min(0).max(1), plafondPF: z.coerce.number().min(0),
  tus: z.coerce.number().min(0).max(1), abattement: z.coerce.number().min(0).max(1), camuSolidarite: z.coerce.number().min(0).max(1),
  seuilCamu: z.coerce.number().min(0), tol: z.coerce.number().min(0), forfaitIts: z.coerce.number().min(0),
  tranches: z.array(tranche).min(2).max(10), partsMax: z.coerce.number().min(1).max(20),
  majHs10: z.coerce.number().min(0).max(5), majHs25: z.coerce.number().min(0).max(5), majHs50: z.coerce.number().min(0).max(5), majHs100: z.coerce.number().min(0).max(5),
  tusRegime: z.enum(TUS_REGIMES.map((r) => r.id) as [string, ...string[]]),
  camuCaisse: z.coerce.number().int().min(0).max(1),
  camuCaisseSal: z.coerce.number().min(0).max(0.2), camuCaissePat: z.coerce.number().min(0).max(0.2),
}).partial().transform((p) => {
  // Le taux de TUS suit le régime choisi, sauf pour un taux fixé par convention ou contrat.
  const reg = TUS_REGIMES.find((r) => r.id === p.tusRegime);
  if (reg && reg.taux !== null) p.tus = reg.taux;
  return p;
});

const rubrique = z.object({
  id: z.string().min(1).max(40), nom: z.string().trim().min(1).max(80), sens: z.enum(["retenue", "patronale"]),
  mode: z.enum(["pct", "fixe"]), valeur: z.coerce.number().min(0).max(1e9),
  base: z.enum(["brut", "plafond_cnss", "plafond_pf", "salaire_base", "net_imposable"]), actif: z.boolean().default(true),
});
const palier = z.tuple([z.coerce.number().int().min(0).max(60), z.coerce.number().min(0).max(100)]);
const compte = z.object({ compte: z.string().trim().min(1).max(20), libelle: z.string().trim().min(1).max(120) });

export const PUT = api(async (req: Request) => {
  const d = await body<any>(req);
  const c = await requireCtx(d?.section === "comptes" ? "accounting.edit" : "company.manage");
  const id = c.company.id;
  const settings = { ...(c.company.settings || {}) };
  switch (d.section) {
    case "identity": {
      const v = identity.parse(d.data);
      await q(`UPDATE companies SET raison_sociale=$2,rccm=$3,niu=$4,adresse=$5,ville=$6,telephone=$7,email=$8,convention=$9 WHERE id=$1`,
        [id, v.raison_sociale, v.rccm, v.niu, v.adresse, v.ville, v.telephone, v.email, v.convention]);
      // Changement de convention : un barème resté identique à celui de l'ancienne convention suit la nouvelle.
      if (v.convention !== c.company.convention) {
        let changed = false;
        if (Array.isArray(settings.baremeAnciennete) && samePaliers(settings.baremeAnciennete, defaultBaremeAnciennete(c.company.convention))) { delete settings.baremeAnciennete; changed = true; }
        if (Array.isArray(settings.majorationConges) && samePaliers(settings.majorationConges, defaultMajorationConges(c.company.convention))) { delete settings.majorationConges; changed = true; }
        if (changed) await q("UPDATE companies SET settings=$2 WHERE id=$1", [id, JSON.stringify(settings)]);
      }
      break;
    }
    case "logo": {
      if (d.data === null) { await q("UPDATE companies SET logo=NULL WHERE id=$1", [id]); break; }
      const m = /^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(d.data || ""));
      if (!m) throw new HttpError(400, "Format de logo non accepté (PNG, JPG ou WebP).");
      const buf = Buffer.from(m[3], "base64");
      if (buf.length > 500 * 1024) throw new HttpError(400, "Logo trop lourd : 500 Ko maximum.");
      const real = sniffMime(buf);
      if (real !== m[1]) throw new HttpError(400, "Le contenu du fichier ne correspond pas à une image PNG, JPG ou WebP.");
      await q("UPDATE companies SET logo=$2 WHERE id=$1", [id, d.data]);
      break;
    }
    case "mention": {
      const v = z.string().max(500, "500 caractères maximum").parse(d.data ?? "");
      await q("UPDATE companies SET mention_legale=$2 WHERE id=$1", [id, v.trim()]);
      break;
    }
    case "modele": {
      const v = z.enum(Object.keys(MODELES) as [string, ...string[]]).parse(d.data);
      if (!(PLANS[c.plan].modeles as readonly string[]).includes(v)) throw new HttpError(403, "Ce modèle n'est pas inclus dans votre plan.");
      await q("UPDATE companies SET modele=$2 WHERE id=$1", [id, v]);
      break;
    }
    case "params":
      settings.params = paramsSchema.parse(d.data);
      break;
    case "rubriques": {
      const v = z.array(rubrique).max(20).parse(d.data);
      if (v.filter((r) => r.sens === "retenue").length > 10 || v.filter((r) => r.sens === "patronale").length > 10)
        throw new HttpError(400, "10 lignes maximum par type de cotisation.");
      settings.rubriques = v;
      break;
    }
    // data null : revenir au barème de la convention collective.
    case "anciennete":
      if (d.data === null) delete settings.baremeAnciennete;
      else settings.baremeAnciennete = z.array(palier).min(1, "Indiquez au moins un palier.").max(60).parse(d.data);
      break;
    case "conges":
      if (d.data === null) delete settings.majorationConges;
      else settings.majorationConges = z.array(palier).max(60).parse(d.data);
      break;
    case "das":
      settings.dasActive = z.boolean().parse(d.data);
      break;
    case "comptes":
      settings.comptes = z.record(z.string(), compte).parse(d.data);
      break;
    case "plan": {
      const v = z.enum(Object.keys(PLANS) as [Plan, ...Plan[]]).parse(d.data);
      const renew = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const modele = (PLANS[v].modeles as readonly string[]).includes(c.company.modele) ? c.company.modele : "essentiel";
      await q("UPDATE companies SET plan=$2, plan_renouvellement=$3, modele=$4 WHERE id=$1", [id, v, renew, modele]);
      break;
    }
    default:
      throw new HttpError(400, "Section inconnue.");
  }
  if (["params", "rubriques", "anciennete", "conges", "das", "comptes"].includes(d.section))
    await q("UPDATE companies SET settings=$2 WHERE id=$1", [id, JSON.stringify(settings)]);
  await audit(id, c.user.id, "Paramètres de l'entreprise modifiés", d.section);
  return json({ ok: true });
});
