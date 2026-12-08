import crypto from "node:crypto";

function deriveKey(secret: string): Buffer {
  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

export function encryptToken(plaintext: string): string {
  const secret = (process.env.APP_SECRET || process.env.CLERK_SECRET_KEY || "").trim();
  if (!secret || !plaintext) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveKey(secret), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${enc.toString("base64url")}`;
}

export function decryptToken(ciphertext: string): string {
  const secret = (process.env.APP_SECRET || process.env.CLERK_SECRET_KEY || "").trim();
  if (!secret || !ciphertext.startsWith("v1:")) return "";
  const parts = ciphertext.split(":");
  if (parts.length !== 4) return "";
  try {
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const data = Buffer.from(parts[3], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", deriveKey(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export function signHmacHex(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export function verifyShopifyHmacBase64(rawBody: string, headerHmac: string, secret: string): boolean {
  if (!headerHmac || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  return safeEqual(expected, headerHmac.trim());
}

export function verifyShopifyQueryHmac(params: URLSearchParams, secret: string): boolean {
  const given = params.get("hmac") || "";
  if (!given || !secret) return false;
  const pairs: string[] = [];
  for (const [k, v] of params.entries()) {
    if (k === "hmac" || k === "signature") continue;
    pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  const digest = crypto.createHmac("sha256", secret).update(pairs.join("&"), "utf8").digest("hex");
  return safeEqual(digest, given.toLowerCase());
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(10).toString("hex")}`;
}
