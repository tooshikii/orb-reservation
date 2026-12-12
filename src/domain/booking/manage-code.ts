import { randomBytes } from "node:crypto";

/** Crockford base32, lowercase: no i, l, o, u. */
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
const LENGTH = 10;
const VALID = /^[0-9a-hjkmnp-tv-z]{10}$/;

/** Random 10-character code (about 50 bits) for `/b/{code}`. Stored without hyphen. */
export function newManageCode(): string {
  // 256 is a multiple of 32, so `& 31` keeps every character equally likely.
  return Array.from(randomBytes(LENGTH), (b) => ALPHABET[b & 31]).join("");
}

/** "k7m2qx9prt" → "k7m2q-x9prt". */
export function formatManageCode(code: string): string {
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

/** Typed or pasted code → stored form, or null. Ignores case and the hyphen; reads o as 0, i and l as 1. */
export function normalizeManageCode(input: string): string | null {
  const code = input
    .toLowerCase()
    .replace(/-/g, "")
    .replace(/o/g, "0")
    .replace(/[il]/g, "1");
  return VALID.test(code) ? code : null;
}
