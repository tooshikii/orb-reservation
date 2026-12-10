import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "./token-crypto";

const key = randomBytes(32).toString("base64");

describe("token crypto", () => {
  it("round-trips a token", () => {
    const sealed = encryptToken("1//refresh-abc", key);
    expect(sealed).not.toContain("refresh-abc");
    expect(decryptToken(sealed, key)).toBe("1//refresh-abc");
  });

  it("uses a fresh IV each time", () => {
    expect(encryptToken("x", key)).not.toBe(encryptToken("x", key));
  });

  it("refuses a wrong key", () => {
    const sealed = encryptToken("x", key);
    expect(() =>
      decryptToken(sealed, randomBytes(32).toString("base64")),
    ).toThrow();
  });

  it("refuses a tampered value", () => {
    const sealed = encryptToken("secret", key);
    const bad = `${sealed.slice(0, -2)}${sealed.endsWith("A") ? "B" : "A"}=`;
    expect(() => decryptToken(bad, key)).toThrow();
  });

  it("refuses a key that is not 32 bytes", () => {
    expect(() => encryptToken("x", "c2hvcnQ=")).toThrow(/32 bytes/);
  });
});
