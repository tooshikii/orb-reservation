# Trial stories

Fixed trial rules (salon-wide, see `../architecture/overview.md` config): book at least 12 h ahead, up to 12 weeks
ahead, free change or cancel until 24 h before, reminder the day before if ticked.
Booking is instant unless it overlaps the open part of a long service; then the stylist approves it (updated 2026-12-16).

## Client

**C-03 Pick a time.** As a client, I want to see free times for my stylist and service, so I can book a time that suits me.
- [ ] Only times that pass every slot rule in `../architecture/availability.md` are shown, in Berlin time.
- [ ] Days show as free, chosen, off (stylist not working) or full.
- [ ] A month picker (C2b) reaches dates further out, up to the horizon.
- [ ] A "Next free" chip (C2 and C2b) opens the day of the earliest free time for this service and selects that time; hidden when nothing is free up to the horizon.
- [ ] A time taken by someone else while I book is refused: show an error toast ("That time was just taken. Please pick another.") and reload the free times; no double booking.
- [ ] Times that need the stylist's OK are marked, with a legend line (see `../owner-meeting-rules/HANDOFF.md` section 2).
- [ ] When nothing fits, a "Contact {name}" link to the stylist's Instagram DMs (special cases are out of scope).

**C-04 Book without an account.** As a client, I want to book with just my name and one way to reach me.
- [ ] Required: name and one contact. A switch picks Instagram (default), or Email (WhatsApp added at rollout).
- [ ] A time that needs approval requires Email in the trial; Instagram is not offered for it.
- [ ] Opening `/{slug}?ig={handle}` pre-fills the handle ("Booking as @handle"); the client types only a name.
- [ ] Email chosen: an optional "remind me the day before" tick box.
- [ ] Optional note to the stylist (max 500 chars), tucked behind "+ Add a note"; hint not to share health information.
- [ ] Privacy notice linked next to the Book button; the booking stores the notice version.
- [ ] Browser autofill works for name and email. No password, no account.

**C-05 Confirmation.** As a client, I want an instant confirmation so I know it worked.
- [ ] On screen (C4): one ticket card with service, stylist, date, time, price ("pay at the salon"), address with map link,
      and the full manage link (never cut off) + QR code + cut-off time, so a screenshot alone is enough. Add-to-calendar is secondary.
- [ ] With email: confirmation email within 1 minute with change/cancel link and `.ics` file.
- [ ] Handle only (C4b): no email; "Screenshot this ticket" is the main call to action, with Copy link, add-to-calendar
      and an optional "Remind me by email" field below.
- [ ] At 390px wide the whole ticket and the screenshot note are visible without scrolling (first 600px).

**C-06 Reminder.** As a client, I want a reminder so I don't forget.
- [ ] One message the day before: WhatsApp clients always, email clients if ticked. Contains change/cancel link and address.

**C-07 Reschedule.** As a client, I want to move my booking without starting over.
- [ ] From the private link (C6), "Change time" reuses C2; the new time is held and the old one freed in one step.
- [ ] The Google Calendar event moves; client and stylist are emailed.
- [ ] After the cut-off, buttons are gone and the page says to message the stylist on Instagram, linking their DMs.

**C-08 Cancel.** As a client, I want to cancel online.
- [ ] From the private link, until the cut-off; asks to confirm; optional reason (only the stylist sees it).
- [ ] The time frees at once, the event leaves the stylist's calendar, stylist and client are emailed.
- [ ] After cancelling: "Cancelled" message and a "Book another time" button back to the stylist page.

## Stylist

**S-01 Join (cut down).** As a stylist, I want to sign in with Google and be live without a developer.
- [ ] The admin creates the stylist (A1 invite); the stylist signs in with that Google account.
- [ ] Signing in connects their Google Calendar (same consent).
- [ ] The booking page is hidden (`draft`) until the stylist has at least one service and working hours, then `live`.

**S-03 Services.** As a stylist, I want my own services with price and duration.
- [ ] Each service: name, description in my own words, price (fixed or "from"), total time, and a "Long service" toggle
      with the opening time (default 60 min) shown as a blocked / open bar.
- [ ] Opening must be shorter than the total time; example text: "Bookings in the open part need your OK."
- [ ] Services can be hidden without deleting; order on the list is the order on the booking page.

**S-04 Weekly hours.** As a stylist, I want to set the days and hours I work.
- [ ] Per weekday: off, or one or more ranges (e.g. Tue 10:00 to 14:00 and 16:00 to 20:00).
- [ ] A range can be "every other week".
- [ ] Saving never moves bookings; bookings now outside hours are listed.

**S-05 Time off.** As a stylist, I want to add holidays and one-off extra hours.
- [ ] Add "I'm off" (date range, whole days or a time range) or "Extra hours" on a day; optional private note.
- [ ] Upcoming entries listed with Remove.
- [ ] Existing bookings in the range are listed with move/cancel/keep.
- [ ] Busy time in Google Calendar also blocks slots, so it need not be entered twice.
- [ ] Making a booking longer or shorter in Google Calendar changes the free times (no clash check).

**S-08 Add a booking from a DM.** As a stylist, I want to enter a time I agreed in a DM so it blocks the slot and lands in my calendar.
- [ ] Client name, Instagram, optional email; service; day; start time from free times.
- [ ] "Squeeze in at another time anyway" allows any time except overlap with another booking.
- [ ] With an email, an optional tick sends the client the normal confirmation with the change/cancel link.
- [ ] Stylist can also move or cancel any of their bookings (from the booking's private link page while signed in).

**S-09 Notifications (cut down).** As a stylist, I want an email for every new, changed or cancelled booking.

**S1 home extras.**
- [ ] Shows calendar connection state; reconnect banner when Google access has expired.
- [ ] Booking link with Copy; "Make a link for one client" builds `/{slug}?ig={handle}`.
- [ ] "My colour": pick one of 6 accents (see design handoff).
- [ ] Bounced-email flags so the stylist can DM the client.

## Admin

**A1 Admin (trial).** As the admin, I want one screen to run the trial.
- [ ] List stylists with status (live, calendar connected, number of services, hours set) and a link to each page.
- [ ] Invite a stylist by email.
- [ ] Edit salon address, directions ("how to find us") and closed days (block everyone).
- [ ] Show the trial booking rules read-only.

## Approval (long-service overlaps only, decided 2026-12-16)

- [ ] A new online booking that overlaps the open part of a long service is `pending`: it holds the slot, the event shows as `Pending:` in Google Calendar.
- [ ] C4 says "Request sent": the stylist confirms within 24 h; the client hears back by email.
- [ ] S1 shows "Waiting for you" with Accept / Decline and time left.
- [ ] Decline, or no answer by `pending_expires_at` (`OPEN OQ-15`): booking cancelled (`declined` / `expired`), slot frees, client told.
- [ ] Bookings the stylist adds (S6) are confirmed directly.

## Cross-cutting

**X-01 Email delivery.** Each email arrives once and within 1 minute (idempotency key). Transactional only.
**X-02 Google Calendar sync.** See `../architecture/integrations.md`.
**X-03 Privacy notice.** Short plain-language notice at `/privacy`, linked from C3 and every email. Collect only name, one contact (email, WhatsApp number or handle), optional note. WhatsApp: consent line on C3, opt-in time stored.
