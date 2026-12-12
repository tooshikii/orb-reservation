import { describe, expect, it } from "vitest";
import { isInAppBrowser } from "./in-app-browser";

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
