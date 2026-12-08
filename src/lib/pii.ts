import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

function key(name: "PII_ENCRYPTION_KEY" | "PII_LOOKUP_KEY"): Buffer {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} is not set`);
  const buf = Buffer.from(raw, "base64");
  if (buf.length < 32) throw new Error(`${name} must be a base64-encoded 32-byte key`);
  return buf.subarray(0, 32);
}

export function normalizePersonalId(v: string): string {
  return v.replace(/\D/g, "");
}

/** AES-256-GCM. Output: base64(iv | tag | ciphertext). */
export function encryptPII(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key("PII_ENCRYPTION_KEY"), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]).toString("base64");
}

export function decryptPII(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key("PII_ENCRYPTION_KEY"), buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
}

/** Keyed hash for duplicate checks and search; independent key from encryption. */
export function lookupHash(value: string): string {
  return createHmac("sha256", key("PII_LOOKUP_KEY")).update(value).digest("hex");
}

export function maskPersonalId(last4: string | null | undefined): string {
  return last4 ? `•••••••${last4}` : "";
}

/** Hash for IPs (consent/rate-limit) so raw IPs are not stored. */
export function hashIp(ip: string): string {
  const k = process.env.PII_LOOKUP_KEY ?? "dev";
  return createHmac("sha256", k).update(`ip:${ip}`).digest("hex").slice(0, 32);
}
