import "server-only";
import fs from "node:fs/promises";
import fss from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR, ON_CLOUDFLARE, cfEnv } from "./db";

/** Coffre-fort : fichiers chiffrés AES-256-GCM sur disque (data/vault). Clé dans data/vault.key ou ELITE_VAULT_KEY. */
const VAULT_DIR = path.join(DATA_DIR, "vault");

/** En ligne (Cloudflare) : fichiers chiffrés dans Workers KV (liaison FICHIERS, 10 Mo max par fichier), clé dans le secret ELITE_VAULT_KEY. */
async function cfVault() {
  const env = await cfEnv();
  if (!env.ELITE_VAULT_KEY) throw new Error("Secret ELITE_VAULT_KEY manquant");
  return { bucket: env.FICHIERS as { put(k: string, v: Uint8Array): Promise<unknown>; get(k: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>; delete(k: string): Promise<void> }, key: Buffer.from(env.ELITE_VAULT_KEY, "base64") };
}
const r2Key = (k: string) => { if (!/^[a-f0-9-]{36}$/.test(k)) throw new Error("clé de stockage invalide"); return `vault/${k}.bin`; };

function key(): Buffer {
  if (process.env.ELITE_VAULT_KEY) return Buffer.from(process.env.ELITE_VAULT_KEY, "base64");
  const f = path.join(DATA_DIR, "vault.key");
  fss.mkdirSync(DATA_DIR, { recursive: true });
  if (!fss.existsSync(f)) fss.writeFileSync(f, crypto.randomBytes(32).toString("base64"), { mode: 0o600 });
  return Buffer.from(fss.readFileSync(f, "utf8").trim(), "base64");
}

const safe = (k: string) => {
  if (!/^[a-f0-9-]{36}$/.test(k)) throw new Error("clé de stockage invalide");
  return path.join(VAULT_DIR, k + ".bin");
};

export async function storeEncrypted(storageKey: string, data: Buffer) {
  const cf = ON_CLOUDFLARE ? await cfVault() : null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", cf ? cf.key : key(), iv);
  const enc = Buffer.concat([c.update(data), c.final()]);
  const out = Buffer.concat([iv, c.getAuthTag(), enc]);
  if (cf) { await cf.bucket.put(r2Key(storageKey), new Uint8Array(out)); return; }
  await fs.mkdir(VAULT_DIR, { recursive: true });
  await fs.writeFile(safe(storageKey), out);
}

export async function readDecrypted(storageKey: string): Promise<Buffer> {
  const cf = ON_CLOUDFLARE ? await cfVault() : null;
  let raw: Buffer;
  if (cf) {
    const o = await cf.bucket.get(r2Key(storageKey), "arrayBuffer");
    if (!o) throw new Error("Fichier introuvable dans le coffre-fort");
    raw = Buffer.from(o);
  } else raw = await fs.readFile(safe(storageKey));
  const d = crypto.createDecipheriv("aes-256-gcm", cf ? cf.key : key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]);
}

export async function removeDocumentFiles(keys: string[]) {
  if (ON_CLOUDFLARE) { const { bucket } = await cfVault(); for (const k of keys) await bucket.delete(r2Key(k)).catch(() => undefined); return; }
  for (const k of keys) await fs.rm(safe(k), { force: true }).catch(() => undefined);
}

/** Vérifie le type réel du fichier (signature) : PDF, PNG ou JPEG. */
export function sniffMime(b: Buffer): string | null {
  if (b.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}
