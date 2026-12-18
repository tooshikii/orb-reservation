/**
 * All UI and email strings (English only in the trial; decision 2026-12-10).
 * Functions take the values they show. Keep one file so a later language is one more file.
 */
/** Minutes from 10:00 as "HH:mm", for the S3 example. */
const clock = (min: number) => {
  const total = 10 * 60 + min;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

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
    tryAgain: "Try again",
    payAtSalon: "pay at the salon",
    /** Instagram DM link where nothing fits or after the cut-off (decided 2026-12-16). */
    contactStylist: (name: string) => `Contact ${name}`,
  },
  pending: {
    booking: "Booking…",
    moving: "Moving…",
    cancelling: "Cancelling…",
    adding: "Adding…",
    sending: "Sending…",
    answering: "Saving…",
  },
  optimistic: {
    saving: "Saving…",
    saved: "Saved ✓",
    rollback: (verb: string, item: string) =>
      `Couldn't ${verb} ${item}. It's back as it was.`,
  },
  loader: {
    loading: "Loading",
    slow: "Still working… the connection is slow.",
    findingTimes: "Finding free times",
  },
  teaser: {
    title: "Orb+ · Something fun is coming",
    studio: "Concept studio",
    city: "Berlin",
    hours: "Tue to Sat, 11 to 20",
    handle: "@orb.plus",
    headline: "Something fun is coming.",
    /** Index 0 is the default subline; a tap on the logo shows the next one. */
    lines: [
      "A new way to book is on its way. Until then, slide into our DMs.",
      "Patience. Your hair is growing anyway.",
      "Stop poking. It tickles.",
      "Nope, still not ready. Soon, promise.",
      "Okay okay. You can book by DM for now.",
    ],
    cta: "DM us on Instagram",
    instagramUrl: "https://www.instagram.com/orb.plus/",
    jump: "Make Orb+ jump",
    sticker: "soon",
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
    /** "Next free" when only a time that needs approval is left. */
    nextAsk: "Next (needs OK)",
    ask: "ask",
    askLegend: (name: string, hours: number) =>
      `Marked times need ${name}'s OK. You'll hear back within ${hours} h.`,
    freeOn: (day: string) => `Free on ${day}`,
    off: "off",
    full: "full",
    noneThisDay: "No free times this day.",
    nothingFits: "Nothing fits?",
    next: "Next →",
    move: "Move →",
    taken: "That time was just taken. Please pick another.",
    changed: "That time just changed. Here are the times now.",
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
    detailsKept: "Pick another time; your details are kept.",
    pickAnother: "← Pick another time",
    step: "2 / 2",
    title: "Almost done",
    name: "Your name",
    reachYou: (name: string) => `How should ${name} reach you?`,
    instagram: "Instagram",
    email: "Email",
    yourInstagram: "Your Instagram",
    yourEmail: "Your email",
    bookingAs: (handle: string) => `Booking as @${handle}`,
    approvalNeedsEmail: (name: string) =>
      `This time needs ${name}'s OK, so we need a way to reach you.`,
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
    slot_changed: "That time just changed. Times reloaded; please pick again.",
    email_required:
      "This time needs your stylist's OK, so we need your email to reach you.",
    not_pending: "This booking isn't waiting for an answer any more.",
    past_cutoff:
      "Less than 24 h to go. Please message your stylist on Instagram.",
    already_cancelled: "This booking is already cancelled.",
    conflict: "Someone just took this time. Pick another.",
    validation: "Please check the fields marked !",
    generic: "Something went wrong on our side. Please try again.",
  },
  auth: {
    signInTitle: "Stylists",
    signInLead: "Sign in with the Google account the salon invited.",
    signInGoogle: "Sign in with Google",
    googleOff: "Google sign-in isn't set up on this server.",
    devLead: "Test login (not in production):",
    devAdmin: "Sign in as admin",
    devSei: "Sign in as Sei",
    devFailed: "Test login didn't work. Is the database seeded?",
    errors: {
      signup_disabled:
        "This Google account isn't invited. Ask the salon admin.",
      default: "Sign-in didn't work. Please try again.",
    },
  },
  me: {
    label: "Stylist",
    hi: (name: string) => `Hi +${name.toUpperCase()}`,
    calendarLead: "Your bookings show up in Google Calendar.",
    connected: "● Connected",
    calendarNone: "Google Calendar isn't connected yet.",
    connect: "Connect Google Calendar",
    reconnectTitle: "Google Calendar is offline.",
    reconnectBody:
      "Bookings still save, but they don't reach your calendar and your busy times there don't block slots.",
    reconnect: "Reconnect",
    draft:
      "Your booking page is hidden until you have a service and working hours.",
    addBooking: "Add a booking from a DM",
    services: "My services",
    serviceCount: (n: number) => (n === 1 ? "1 service" : `${n} services`),
    hours: "My working hours",
    hoursNone: "Not set",
    timeOff: "Time off",
    timeOffNext: (from: string, to: string) =>
      from === to ? `Next: ${from}` : `Next: ${from} to ${to}`,
    timeOffNone: "Nothing coming up",
    colour: "My colour",
    colourPreview: (name: string) =>
      `${name} · how clients see your chosen times`,
    yourColour: "your colour",
    accents: {
      ice: "Ice",
      acid: "Acid",
      bubble: "Bubble",
      tangerine: "Tangerine",
      lilac: "Lilac",
      mint: "Mint",
    },
    link: "My booking link",
    linkHint: "Paste it in your Instagram bio, auto-reply or DMs.",
    oneClient: "Make a link for one client",
    oneClientHandle: "Their Instagram",
    oneClientHint: "The link fills in their handle when they book.",
    emailNote:
      "You get an email when a client books, moves or cancels. Not for changes you make.",
    bouncedTitle: "Emails that bounced",
    bouncedHint:
      "These clients didn't get our emails. Message them on Instagram.",
    bouncedRow: (client: string, service: string, when: string) =>
      `${client} · ${service} · ${when}`,
    dm: "DM",
    open: "Open",
    waitingTitle: "Waiting for you",
    waitingHint: "These times overlap a long service. Say yes or no.",
    waitingRow: (service: string, client: string, when: string) =>
      `${service} · ${client} · ${when}`,
    waitingUntil: (when: string) => `Ends on its own ${when}`,
    accept: "Accept",
    decline: "Decline",
    movedTitle: "Moved in Google",
    movedRow: (client: string, service: string, when: string) =>
      `${client} · ${service} · ${when}`,
    movedHint: (client: string, googleWhen: string) =>
      `Moved in Google to ${googleWhen}. Tell ${client} or move it here.`,
    admin: "Admin",
    signOut: "Sign out",
    saved: "Saved.",
    weekdaysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    weekdaysLong: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ],
    dayRange: (a: string, b: string) => `${a} to ${b}`,
    outsideTitle: "These bookings are now outside your hours",
    outsideHint:
      "Nothing moved. Move or cancel them, or keep them as they are.",
    moveOrCancel: "Move or cancel ›",
    servicesPage: {
      title: "My services",
      lead: "The order here is the order on your booking page.",
      add: "+ Add a service",
      hidden: "hidden",
      long: (opening: number) => `long · ${opening} min blocked`,
      up: (name: string) => `Move ${name} up`,
      down: (name: string) => `Move ${name} down`,
      show: (name: string) => `Show ${name} to clients`,
      none: "No services yet.",
    },
    service: {
      newTitle: "New service",
      editTitle: "Edit service",
      name: "Name",
      description: "In your own words",
      price: "Price (€)",
      priceFrom: 'Price is a "from" price',
      duration: "Total time (minutes)",
      longService: "Long service",
      opening: "Blocked opening (minutes)",
      blocked: "blocked",
      open: "open",
      longExample: (opening: number, total: number) =>
        `Example: start at 10:00, blocked until ${clock(opening)}, open until ${clock(total)}. Bookings in the open part need your OK.`,
      hidden: "Hide from clients for now",
      save: "Save",
      errors: {
        name: "Please add a name (up to 80 characters).",
        description: "Up to 500 characters.",
        price: "Please add a price in euros, like 60 or 12.50.",
        duration: "Please add the total time in minutes (5 to 600).",
        opening:
          "The opening must be at least 15 minutes and end at least 15 minutes before the end.",
        generic: "Something went wrong. Please try again.",
      },
    },
    hoursPage: {
      title: "My working hours",
      off: "Off",
      add: "+ Add hours",
      from: "From",
      to: "To",
      remove: "Remove",
      everyOther: "every other week",
      startsWeek: "Every other week starts",
      yourHours: "your hours",
      thisWeek: "This week",
      nextWeek: "Next week",
      save: "Save hours",
      savedNone: "Saved. No bookings fall outside your hours.",
      errors: {
        order: "Each range must end after it starts.",
        overlap: "Ranges on one day can't overlap.",
        time: "Please use times like 10:00.",
        generic: "Something went wrong. Please try again.",
      },
    },
    timeOffPage: {
      title: "Time off",
      comingUp: "Coming up",
      none: "Nothing coming up.",
      remove: "Remove",
      kind: "What",
      off: "I'm off",
      extra: "Extra hours",
      from: "From",
      to: "To",
      day: "Day",
      wholeDays: "Whole days",
      fromTime: "From time",
      toTime: "To time",
      note: "Private note (optional)",
      add: "Add",
      added: "Added.",
      clashTitle: "Bookings in that time",
      clashHint: "Nothing moved. Move or cancel them, or keep them.",
      calendarHint:
        "Busy times in your Google Calendar also block slots, so you don't need to add them twice.",
      offRow: "Off",
      extraRow: "Extra",
      offItem: "the time off",
      extraItem: "the extra hours",
      errors: {
        date: "Please pick a date.",
        time: "Please add a time like 10:00.",
        order: "The end must be after the start.",
        note: "Notes can be up to 200 characters.",
        generic: "Something went wrong. Please try again.",
      },
    },
    add: {
      title: "Add a booking",
      clientName: "Client name",
      instagram: "Instagram",
      email: "Email (optional)",
      service: "Service",
      day: "Day",
      time: "Start time",
      loading: "Finding free times…",
      noTimes: "No free times this day.",
      squeeze: "Squeeze in at another time anyway",
      squeezeTime: "Start time",
      squeezeHint:
        "Skips your hours and Google busy time, never another booking.",
      sendConfirmation: (name: string) =>
        `Email ${name || "the client"} a confirmation`,
      submit: "Add booking",
      added: "Added to your Google Calendar.",
      addedNoCalendar: "Added.",
      another: "Add another",
      openBooking: "Open booking",
      errors: {
        name: "Please add the client's name.",
        contact: "Please add their Instagram or email.",
        handle: "Letters, numbers, . and _ only.",
        email: "Please add a valid email.",
        service: "Please pick a service.",
        time: "Please pick a time.",
      },
    },
    booking: {
      title: "Booking",
      client: "Client",
      contact: "Contact",
      note: "Note",
      status: {
        pending: "Waiting for you",
        confirmed: "Confirmed",
        cancelled: "Cancelled",
      },
      move: "Move",
      cancel: "Cancel booking",
      cancelTitle: (service: string, client: string, when: string) =>
        `Cancel ${service} for ${client} on ${when}?`,
      cancelEmail: (client: string) => `${client} gets an email.`,
      cancelNoEmail: (client: string) =>
        `${client} gave no email. Message them on Instagram.`,
      cancelConfirm: "Yes, cancel",
      keep: "Keep it",
      moved: "Moved.",
      cancelled: "Cancelled.",
      asStylist: "You're this booking's stylist.",
      openAsStylist: "Move or cancel as stylist ›",
    },
  },
  admin: {
    label: "Admin",
    title: "Run the trial",
    stylists: "Stylists",
    live: "live",
    draft: "draft",
    state: (calendar: string, services: number, hours: boolean) =>
      `${calendar} · ${services === 1 ? "1 service" : `${services} services`} · ${hours ? "hours set" : "no hours"}`,
    calendar: {
      connected: "Google Calendar connected",
      needs_reconnect: "Google Calendar needs reconnecting",
      none: "Google Calendar not connected",
    },
    openPage: "Open page ›",
    invite: "Invite a stylist",
    inviteName: "Name",
    inviteEmail: "Google email",
    inviteSlug: "Page name (orb/…)",
    inviteHandle: "Instagram (optional)",
    inviteSubmit: "Invite",
    invited: (name: string) => `Invited. We emailed ${name} a sign-in link.`,
    salon: "Salon",
    address: "Address",
    directions: "How to find us",
    saveSalon: "Save salon",
    closedDays: "Closed days (block everyone)",
    addClosed: "Add",
    removeClosed: (day: string) => `Remove ${day}`,
    noClosed: "No closed days.",
    rules: "Booking rules for everyone",
    rulesList: (r: {
      MIN_NOTICE_HOURS: number;
      HORIZON_WEEKS: number;
      CHANGE_CUTOFF_HOURS: number;
      REMINDER_HOURS_BEFORE: number;
      SLOT_STEP_MINUTES: number;
    }) => [
      `Book at least ${r.MIN_NOTICE_HOURS} h ahead`,
      `Book up to ${r.HORIZON_WEEKS} weeks ahead`,
      `Free change or cancel until ${r.CHANGE_CUTOFF_HOURS} h before`,
      `Reminder email ${r.REMINDER_HOURS_BEFORE} h before, if ticked`,
      `Start times every ${r.SLOT_STEP_MINUTES} minutes`,
    ],
    myHome: "My stylist home ›",
    errors: {
      name: "Please add a name.",
      email: "Please add a valid email.",
      slug: "Lower-case letters, numbers and - only, and not a reserved name.",
      handle: "Letters, numbers, . and _ only.",
      email_taken: "That email already has a stylist.",
      slug_taken: "That page name is taken.",
      address: "Up to 200 characters.",
      directions: "Up to 500 characters.",
      date: "Please pick a date.",
    },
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
      approved: (service: string, when: string) =>
        `Confirmed: ${service}, ${when}`,
      declined: (service: string, when: string) =>
        `Not possible: ${service}, ${when}`,
      expired: (service: string, when: string) =>
        `Request ended: ${service}, ${when}`,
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
      approved: (client: string, stylist: string) =>
        `Hi ${client}, ${stylist} said yes. You're booked.`,
      declined: (client: string, stylist: string) =>
        `Hi ${client}, ${stylist} can't take this time.`,
      expired: (client: string, stylist: string) =>
        `Hi ${client}, your request to ${stylist} ran out.`,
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
    declinedBody: (stylist: string) =>
      `Sorry, ${stylist} can't fit you in then. Pick another time.`,
    expiredBody: (stylist: string) =>
      `${stylist} couldn't answer in time, so the request ended. Pick another time.`,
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

/** Error copy for a `?error=` / `?err=` code, or null if unknown. */
export function errorText(code: string | undefined): string | null {
  return code && code in en.errors
    ? en.errors[code as keyof typeof en.errors]
    : null;
}
