# Screens

Drawn screens are in `../design/mockups/` (C1, C2, C3, C4, C5, S1). Build the others from the design components
with the content below. Design overrides win: the client flow after choosing a service is 2 steps (pick a time,
then details). A "Next free" chip on C2 and C2b jumps to the earliest free time (restored 2026-12-10).

Placeholders in `[brackets]` are seed data (`OPEN OQ-07`).

## Client

| ID | Screen | Content and logic |
|---|---|---|
| C1 | Stylist page | Header, photo, "Book with {name}", role + Instagram handle, service list (name, price, about-time, description, Choose). Footer: address, privacy link. Mockup drawn |
| C2 | Pick a time | Summary card (service, time, price, Change), "Next free" chip (earliest free day + time; tap opens that day with the time selected; hidden when nothing is free), day chips, free times grid, "All times are Berlin time", approval marks + legend, "Nothing fits? Contact {name}". "Pick a date ›" next to the month name opens C2b. Mockup drawn |
| C2b | Pick a date | Month grid with prev/next month. Day marks: dot = free times, grey = off, struck = fully booked. Months past the horizon greyed out. Quick chips: "Next free" (back to C2 with the earliest free time selected), "Next week", "In a month". Tapping a day returns to C2 on that day. Mockup drawn |
| C3 | Details | Summary card, name, contact switch (Instagram default / Email; approval times: Email only; WhatsApp at rollout), reminder tick (email only), "+ Add a note", privacy link, Book button. Pre-filled handle shows "Booking as @handle". Mockup drawn |
| C4 | Booked (email given) | Same booking ticket as C4b (see `../design/HANDOFF.md`, "C4 booked ticket"); "Details sent to {email}" replaces the reminder link |
| C4b | Booked (Instagram only) | Booking ticket: "You're booked, @handle.", when, what, with, pay, where, then the full manage URL (wrapped, never cut) + QR code + change/cancel cut-off. Under it "↑ Screenshot this ticket." as the main call to action, then Copy link + Calendar, "Remind me by email ›" (email field + Add), "{Stylist} will DM you on Instagram too". Mockup drawn |
| C5 | Confirmation email | Mockup drawn. Reminder, changed and cancelled emails reuse the layout |
| C6 | My booking (`/b/{code}`) | Service with stylist, date and time range, price + address, "Booked for {name}", Change time (to C2), Cancel booking (to C7), "You can change or cancel here until {cut-off}". After cut-off: buttons gone, "Less than 24 h to go. Please message {name} on Instagram" + DM link |
| C7 | Cancel | "Cancel your {service} on {date} at {time}?", "The time goes back to {name}'s calendar", optional reason, "Yes, cancel" (primary), "Keep my booking". After: "Cancelled. We've emailed you a copy." (email clients) + "Book another time" to C1 |

## Stylist

| ID | Screen | Content and logic |
|---|---|---|
| S1 | Home | Greeting, Google Calendar connected state, "+ Add a booking from a DM", settings rows (My services, My working hours, Time off, My colour), My booking link + Copy, "Make a link for one client" (handle → link), note "You get an email for every new, changed or cancelled booking". "Waiting for you" approval block when there are pending bookings; "Moved in Google" flags. Mockup drawn |
| S2 | My services | Ordered list: name, time, "long" tag with opening, price, "hidden" tag; tap to edit (S3); "+ Add a service" |
| S3 | Edit a service | Name, description, price (+ "from"), total time, "Long service" toggle with opening time (default 60 min) and a blocked / open bar, example text, "Hide from clients for now", Save |
| S4 | Working hours | Mon to Sun rows: Off or ranges, "+ Add hours", "every other week" per range, Save. After save, list bookings now outside hours |
| S5 | Time off | "Coming up" list with Remove; add form: I'm off / Extra hours switch, from, to, whole-days toggle, private note, Add. Warn with the list of bookings in that range |
| S6 | Add a booking from a DM | Client name, Instagram, Email (optional), service, day, start time chips, "Squeeze in at another time anyway", "Email {client} a confirmation" (only with email), Add booking. After: "Added to your Google Calendar." |

## Admin

| ID | Screen | Content and logic |
|---|---|---|
| A1 | Admin | Stylists list (name, live state, "Google Calendar connected · N services · hours set", open page link), Invite; Salon: address and directions, closed days; Booking rules for everyone (read-only trial values) |
