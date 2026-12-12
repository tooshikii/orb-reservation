/**
 * All UI and email strings (English only in the trial; decision 2026-12-10).
 * Functions take the values they show. Keep one file so a later language is one more file.
 */
export const en = {
  salon: {
    name: "ORB+",
    city: "Berlin",
    homeLabel: "Orb+ home",
    logoAlt: "Orb+",
  },
  common: {
    back: "Back",
    change: "Change",
    berlinTime: "Berlin time.",
    privacy: "Privacy",
    map: "Map",
    copy: "Copy",
    copied: "Copied",
    dismiss: "Dismiss",
    payAtSalon: "pay at the salon",
    messageOnInstagram: (name: string) => `Message ${name} on Instagram`,
  },
  stylist: {
    title: (name: string) => `+${name.toUpperCase()}`,
    role: "Hair stylist at Orb+",
    photoPlaceholder: (name: string) => `${name}'s photo`,
    pickService: "Pick a service",
    bookWith: (name: string) => `Book with ${name}`,
    noServices: "No services to book yet.",
  },
  pickTime: {
    step: "1 / 2",
    title: "Pick a time",
    changeTitle: "Pick a new time",
    pickDate: "Pick a date ›",
    nextFree: "Next free",
    freeOn: (day: string) => `Free on ${day}`,
    off: "off",
    full: "full",
    noneThisDay: "No free times this day.",
    nothingFits: "Nothing fits?",
    next: "Next →",
    move: "Move →",
    taken: "That time was just taken. Please pick another.",
  },
  pickDate: {
    title: "Pick a date",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    nextWeek: "Next week",
    inAMonth: "In a month",
    legend: "Dot: free times · grey: off · struck: fully booked",
  },
  details: {
    step: "2 / 2",
    title: "Almost done",
    name: "Your name",
    reachYou: (name: string) => `How should ${name} reach you?`,
    instagram: "Instagram",
    email: "Email",
    yourInstagram: "Your Instagram",
    yourEmail: "Your email",
    bookingAs: (handle: string) => `Booking as @${handle}`,
    emailHint:
      "Pick Email to get a confirmation and an optional reminder the day before.",
    reminder: "Remind me the day before",
    addNote: (name: string) => `+ Note for ${name}`,
    noteLabel: "Note",
    noteHint: "Please don't share health information here.",
    whatWeKeep: "What we keep",
    book: "Book it",
    cutoffNote: "Free to change or cancel until 24 h before.",
    errors: {
      name: "Please add your name.",
      handle: "Please add your Instagram handle (letters, numbers, . and _).",
      email: "Please add a valid email.",
      note: "Notes can be up to 500 characters.",
      generic: "Something went wrong. Please try again.",
    },
  },
  linkNotFound: {
    title: "This link doesn't work.",
    body: "Check the code in your screenshot, or message your stylist on Instagram.",
  },
  booked: {
    headerLabel: "Booked ✓",
    titleHandleLead: "You're booked,",
    requestTitleLead: "Request sent,",
    confirmsWithin: (name: string) => `${name} confirms within 24 h`,
    sentTo: (email: string) => `Details sent to ${email}`,
    linkLabel: "Your booking link",
    ticket: "Your booking",
    rows: {
      when: "When",
      what: "What",
      with: "With",
      pay: "Pay",
      where: "Where",
    },
    timeRange: (start: string, end: string) => `${start} – about ${end}`,
    payAt: (price: string) => `${price} at the salon`,
    changeCancel: "Change / cancel",
    until: (cutoff: string) => `until ${cutoff}`,
    qrLabel: "QR code for your booking link",
    screenshot: "↑ Screenshot this ticket.",
    screenshotBody: "That's all you need. The link in it is your booking.",
    copyLink: "Copy link",
    calendar: "+ Calendar",
    addGoogle: "Google Calendar",
    addOther: "Apple / other (.ics)",
    remindByEmail: "Remind me by email ›",
    dmToo: (name: string) => `${name} will DM you on Instagram too.`,
    reminderAsk: "Your email",
    reminderAdd: "Add",
    reminderAdded: "Done. We'll email you the day before.",
  },
  myBooking: {
    label: "My booking",
    withStylist: (service: string, name: string) => `${service} with ${name}`,
    when: (start: string, end: string) => `${start} – about ${end}`,
    bookedFor: (name: string) => `Booked for ${name}`,
    changeTime: "Change time",
    cancel: "Cancel booking",
    canChangeUntil: (when: string) =>
      `You can change or cancel here until ${when}.`,
    tooLate: "Less than 24 h to go.",
    pending: "Waiting for the stylist to confirm.",
    cancelledTitle: "Cancelled.",
    cancelledEmailed: "We've emailed you a copy.",
    bookAnother: "Book another time",
    moved: "Moved. Here's your new time.",
  },
  cancel: {
    label: "Cancel",
    title: (service: string, date: string, time: string) =>
      `Cancel your ${service} on ${date} at ${time}?`,
    freesTime: (name: string) => `The time goes back to ${name}'s calendar.`,
    reason: "Reason (optional, only the stylist sees it)",
    confirm: "Yes, cancel",
    keep: "Keep my booking",
  },
  errors: {
    not_found: "We couldn't find that booking.",
    not_offered: "That time isn't free any more. Please pick another.",
    slot_taken: "That time was just taken. Please pick another.",
    past_cutoff:
      "Less than 24 h to go. Please message your stylist on Instagram.",
    already_cancelled: "This booking is already cancelled.",
  },
  auth: {
    signInTitle: "Stylists",
    signInLead: "Sign in with the Google account the salon invited.",
    signInGoogle: "Sign in with Google",
    errors: {
      signup_disabled:
        "This Google account isn't invited. Ask the salon admin.",
      default: "Sign-in didn't work. Please try again.",
    },
    signedInAs: (email: string) => `Signed in as ${email}`,
    calendar: {
      connected: "Google Calendar connected",
      needs_reconnect: "Google Calendar needs reconnecting. Sign in again.",
      none: "Google Calendar not connected",
    },
    signOut: "Sign out",
    meLater: "Your home screen comes next.",
  },
  email: {
    fromName: (stylist: string) => `${stylist} at ORB`,
    /** "Tue 15 Dec at 16:00". */
    when: (day: string, time: string) => `${day} at ${time}`,
    subject: {
      confirmation: (service: string, when: string) =>
        `Booked: ${service}, ${when}`,
      requested: (service: string, when: string) =>
        `Request sent: ${service}, ${when}`,
      changed: (service: string, when: string) => `Moved: ${service}, ${when}`,
      cancelled: (service: string, when: string) =>
        `Cancelled: ${service}, ${when}`,
      /** `day` is "Today", "Tomorrow" or "Tue 15 Dec". */
      reminder: (day: string, service: string, time: string) =>
        `${day}: ${service} at ${time}`,
    },
    today: "Today",
    tomorrow: "Tomorrow",
    headline: {
      confirmation: (client: string, stylist: string) =>
        `Hi ${client}, you're booked with ${stylist}.`,
      requested: (client: string, stylist: string) =>
        `Hi ${client}, your request is with ${stylist}.`,
      changed: (client: string, stylist: string) =>
        `Hi ${client}, your booking with ${stylist} moved.`,
      cancelled: (client: string, stylist: string) =>
        `Hi ${client}, your booking with ${stylist} is cancelled.`,
      reminder: (client: string, stylist: string) =>
        `Hi ${client}, see you soon with ${stylist}.`,
    },
    confirmsWithin: (stylist: string, hours: number) =>
      `${stylist} confirms within ${hours} h.`,
    what: (service: string, duration: string, price: string) =>
      `${service} · ${duration} · ${price}`,
    changeOrCancel: "Change or cancel",
    addToCalendar: "Add to my calendar",
    cutoff: (hours: number, stylist: string) =>
      `Free to change or cancel until ${hours} h before. After that, message ${stylist} on Instagram.`,
    cancelledBody: "The time is free again.",
    bookAnother: "Book another time",
    footer: "You get this because you booked.",
    privacyNotice: "Privacy notice",
    icsFilename: "orb-booking.ics",
    stylist: {
      subject: {
        booked: (service: string, client: string, when: string) =>
          `New booking: ${service} · ${client}, ${when}`,
        requested: (service: string, client: string, when: string) =>
          `New request: ${service} · ${client}, ${when}`,
        changed: (service: string, client: string, when: string) =>
          `Moved: ${service} · ${client}, now ${when}`,
        cancelled: (service: string, client: string, when: string) =>
          `Cancelled: ${service} · ${client}, ${when}`,
      },
      line: {
        booked: (service: string, client: string, when: string) =>
          `New: ${service} · ${client} · ${when}`,
        requested: (service: string, client: string, when: string) =>
          `New request, waiting for you: ${service} · ${client} · ${when}`,
        changed: (service: string, client: string, from: string, to: string) =>
          `Moved: ${service} · ${client} · ${from} → ${to}`,
        cancelled: (service: string, client: string, when: string) =>
          `Cancelled by the client: ${service} · ${client} · ${when}`,
      },
      contact: (email: string | null, handle: string | null) =>
        [handle && `@${handle}`, email ?? "no email given"]
          .filter(Boolean)
          .join(" · "),
      reason: (text: string) => `Reason: ${text}`,
      note: (text: string) => `Note: ${text}`,
      open: "Open booking",
      footer: "You get an email for every new, changed or cancelled booking.",
    },
    reconnect: {
      subject: "Reconnect your Google Calendar",
      headline: (stylist: string) => `Hi ${stylist}, your calendar is offline.`,
      body: "Google stopped letting ORB+ use your calendar. Bookings still save, but they won't reach Google Calendar and your busy times there won't block slots until you sign in again.",
      signIn: "Sign in again",
      footer: "We send this once, when Google refuses access.",
    },
    invite: {
      subject: "Your invite to ORB+ bookings",
      headline: (name: string) => `Hi ${name}, you're invited to ORB+.`,
      body: "Sign in with the Google account for this email. Signing in also connects your Google Calendar. Add a service and your working hours, and your booking page goes live.",
      signIn: "Sign in with Google",
      footer: "You get this because the salon admin invited you.",
    },
  },
  privacy: {
    title: "What we keep",
    placeholder: "[Placeholder privacy notice. Final text pending (OQ-11).]",
    body: [
      "To book we keep your name, your Instagram handle and/or email, and any note you add.",
      "We use them only to run your booking and send the emails you asked for. No marketing.",
      "To have your data deleted, message the salon.",
    ],
  },
} as const;

export type Messages = typeof en;
export const t = en;
