/** Google refused the stylist's access (revoked or expired). Stylist must sign in again. */
export class CalendarAuthError extends Error {
  constructor(readonly stylistId: string) {
    super(`Calendar access refused for stylist ${stylistId}`);
    this.name = "CalendarAuthError";
  }
}

/** Stylist has no calendar connected yet. Writes wait until they sign in. */
export class CalendarNotConnectedError extends Error {
  constructor(readonly stylistId: string) {
    super(`No calendar connected for stylist ${stylistId}`);
    this.name = "CalendarNotConnectedError";
  }
}
