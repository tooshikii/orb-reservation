# Handoff: fix Google Calendar event list (400) in calendar-sync job

## Symptom (staging, 2026-12-14)
Vercel runtime log every 5 min from `/api/jobs/calendar-sync`:

```
calendar list failed for stylist <id> Error: Google GET /calendars/primary/events: 400
```

Event upserts (PUT) work. Only the list step fails, so the job `continue`s and never re-queues bookings whose Google event is missing (e.g. stylist deleted it in Google). Self-healing is effectively off.

## Cause
`src/ports/calendar/google.ts` → `GoogleCalendar.listBookingIds`:

```ts
privateExtendedProperty: "orbBookingId",
```

Google requires `privateExtendedProperty` in the form `propertyName=value`. A bare name is rejected with 400. There is no "has property" filter in the Calendar API.

## Fix
1. Remove the `privateExtendedProperty` param from the query. The loop already filters client-side on `e.extendedProperties?.private?.orbBookingId`, so behaviour stays the same.
2. Optional: add `fields=items(status,extendedProperties/private/orbBookingId),nextPageToken` to keep responses small (list runs every 5 min per stylist over the 8-week window).
3. Include the Google response body in the thrown error in `call()` (truncate to ~500 chars, no tokens/headers). Today only the status code is logged, which made this and the earlier 403 (Calendar API not enabled) hard to diagnose.

## Tests
- `src/ports/calendar/contract.test.ts` / MSW handler for `GET /calendars/:id/events`: make the fake Google reject `privateExtendedProperty` without `=` with 400 (mirrors real API), and assert `listBookingIds` still returns only events that carry `orbBookingId` and are not `cancelled`.
- `src/server/calendar/sync.int.test.ts`: event missing in Google → booking set back to `gcalSync: "pending"` and re-pushed on next run.

## Verify on staging after deploy
Vercel Logs, search `calendar list failed`: no new entries after the next 5-min cron run. Delete a synced ORB event in Google Calendar; within ~10 min it reappears.
