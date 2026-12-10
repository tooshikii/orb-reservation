import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** AES-256-GCM for stored Google refresh tokens. Format: `v1.{iv}.{tag}.{data}` (base64url). */
const VERSION = "v1";

function keyBytes(key: string | undefined): Buffer {
  if (!key) throw new Error("TOKEN_ENCRYPTION_KEY is not set");
  const buf = Buffer.from(key, "base64");
  if (buf.length !== 32)
    throw new Error("TOKEN_ENCRYPTION_KEY must be 32 bytes, base64");
  return buf;
}

export function encryptToken(
  plain: string,
  key = process.env.TOKEN_ENCRYPTION_KEY,
): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(key), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const parts = [iv, cipher.getAuthTag(), data].map((b) =>
    b.toString("base64url"),
  );
  return [VERSION, ...parts].join(".");
}

export function decryptToken(
  sealed: string,
  key = process.env.TOKEN_ENCRYPTION_KEY,
): string {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== VERSION || !iv || !tag || data === undefined)
    throw new Error("Unknown token format");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    keyBytes(key),
    Buffer.from(iv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(data, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
