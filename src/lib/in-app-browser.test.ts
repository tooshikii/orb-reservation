import { describe, expect, it } from "vitest";
import { cardMorphOn, isInAppBrowser } from "./in-app-browser";

describe("isInAppBrowser", () => {
  it.each([
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Instagram 350.0.0",
      true,
    ],
    [
      "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 musical_ly_2024 BytedanceWebview/d8a21c6",
      true,
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1",
      false,
    ],
    ["", false],
  ])("%s → %s", (ua, expected) => {
    expect(isInAppBrowser(ua)).toBe(expected);
  });
});

describe("cardMorphOn", () => {
  const ig = "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Instagram 350.0.0";
  const safari = "Mozilla/5.0 (iPhone) Version/18.0 Mobile/15E148 Safari/604.1";
  it("is on in normal browsers", () => {
    expect(cardMorphOn(safari, false)).toBe(true);
  });
  it("is off in in-app browsers until the flag allows it", () => {
    expect(cardMorphOn(ig, false)).toBe(false);
    expect(cardMorphOn(ig, true)).toBe(true);
  });
});
