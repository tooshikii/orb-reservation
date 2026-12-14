/** Instagram or TikTok in-app browser, from the user agent. There, only "Google Calendar" is shown on C4. */
export function isInAppBrowser(userAgent: string | null | undefined): boolean {
  return /\bInstagram\b|musical_ly|BytedanceWebview|TikTok/i.test(
    userAgent ?? "",
  );
}

/**
 * T2 card morph in Instagram/TikTok WebViews. Off until tested on phones
 * (HANDOFF loading-and-optimistic §4). T1 still plays there.
 */
export const CARD_MORPH_IN_APP = false;

/** Whether the T2 shared card morph plays in this browser. */
export function cardMorphOn(
  userAgent: string | null | undefined,
  inAppAllowed = CARD_MORPH_IN_APP,
): boolean {
  return inAppAllowed || !isInAppBrowser(userAgent);
}
