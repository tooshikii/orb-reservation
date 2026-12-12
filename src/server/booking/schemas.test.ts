import { describe, expect, it } from "vitest";
import { detailsSchema } from "./schemas";

describe("detailsSchema", () => {
  it("normalises an Instagram handle", () => {
    const r = detailsSchema.parse({
      contact: "instagram",
      name: " Mia ",
      instagramHandle: "@Mia.Berlin",
    });
    expect(r).toMatchObject({ name: "Mia", instagramHandle: "mia.berlin" });
  });

  it("requires the email when Email is picked", () => {
    expect(
      detailsSchema.safeParse({ contact: "email", name: "Mia" }).success,
    ).toBe(false);
  });

  it("rejects a note over 500 characters", () => {
    const r = detailsSchema.safeParse({
      contact: "instagram",
      name: "Mia",
      instagramHandle: "mia",
      note: "x".repeat(501),
    });
    expect(r.success).toBe(false);
  });

  it("rejects a bad handle", () => {
    expect(
      detailsSchema.safeParse({
        contact: "instagram",
        name: "Mia",
        instagramHandle: "mia berlin",
      }).success,
    ).toBe(false);
  });
});
