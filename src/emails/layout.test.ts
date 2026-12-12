import { describe, expect, it } from "vitest";
import { sp } from "./layout";

describe("sp", () => {
  it("allows only space tokens", () => {
    expect(sp(16)).toBe("16px");
    expect(() => sp(15)).toThrow(/not a space token/);
  });
});
