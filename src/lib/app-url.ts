/** Absolute base for links in emails, calendar events and the C4 ticket. OPEN OQ-12: host from `APP_URL`. */
export const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";
