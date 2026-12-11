import { plainTextSelectors, render } from "@react-email/components";
import type { ReactElement } from "react";

/** HTML and plain-text bodies of a React Email template. */
export async function renderEmail(react: ReactElement) {
  const [html, text] = await Promise.all([
    render(react),
    render(react, {
      plainText: true,
      htmlToTextOptions: {
        selectors: [
          ...plainTextSelectors,
          { selector: "h1", options: { uppercase: false } },
        ],
      },
    }),
  ]);
  return { html, text };
}

/** `"Sei at ORB" <bookings@…>`. Quotes the name for RFC 5322. */
export function fromHeader(name: string, address: string) {
  return `"${name.replace(/["\\]/g, "")}" <${address}>`;
}
