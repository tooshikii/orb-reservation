/** Instagram or TikTok in-app browser, from the user agent. There, only "Google Calendar" is shown on C4. */
export function isInAppBrowser(userAgent: string | null | undefined): boolean {
  return /\bInstagram\b|musical_ly|BytedanceWebview|TikTok/i.test(
    userAgent ?? "",
  );
}
