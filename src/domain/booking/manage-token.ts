import { randomBytes } from "node:crypto";

/** Random 128-bit URL-safe token for `/b/{token}`. */
export function newManageToken(): string {
  return randomBytes(16).toString("base64url");
}
