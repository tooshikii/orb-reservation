# Stories handoff: ORB+ booking trial (POC)

Status: ready. Updated 2026-12-10.

The trial has 1 stylist and 1 admin, then rolls out to 5 to 6 stylists. Clients reach a stylist's page from a
link the stylist sends in Instagram DMs or puts in their bio. Booking messages go by email (WhatsApp at rollout).

## Files

| File | What it covers |
|---|---|
| `stories.md` | Trial stories with acceptance criteria |
| `screens.md` | Content and logic per screen, including screens not drawn in the design handoff |

## Roles

| Role | Signs in | Can do |
|---|---|---|
| Client | never | Book, change, cancel through a private link |
| Stylist | Google | Own services, hours, time off, DM bookings, booking link |
| Admin | Google | Stylists, salon details, approval switch; may also be a stylist |

## Trial scope

| Story | Trial |
|---|---|
| C-03 Pick a time | in |
| C-04 Book without an account | in |
| C-05 Confirmation | in |
| C-06 Reminder | in |
| C-07 Reschedule | in |
| C-08 Cancel | in |
| S-01 Join | in, cut down: admin sets up accounts, stylist signs in with Google |
| S-03 Services | in, with long services (blocked opening); no shared starter list |
| S-04 Weekly hours | in |
| S-05 Time off | in, cut down |
| S-08 Add or change a booking myself | in |
| S-09 Notifications | in, cut down: email only |
| A1 Admin screen | in, minimal (one screen) |
| X-01 Email delivery | in |
| X-02 Google Calendar sync | in (`OPEN OQ-03`) |
| X-03 Privacy notice | in, cut down: short notice (`OPEN OQ-11`) |

## Not in the trial

C-01 browse stylists / salon home with profiles, C-02 book any stylist, C-09 remember me / book again,
S-02 public profile beyond photo and services, S-06 per-stylist booking rules (salon-wide constants instead),
S-07 booking list in the app (Google Calendar is the stylist's booking view), A-01 to A-07 beyond the A1 screen
(combined booking view, message text editing, data export/delete: done by hand), X-04 automatic deletion,
X-05 multiple languages (trial is English only; more languages later), payments and deposits, marketing messages, any-stylist booking (later, by priority list, `OPEN OQ-16`), special-case bookings on the site, Instagram API,
shared-chair limits, bot protection (needed before full launch, not the trial).
