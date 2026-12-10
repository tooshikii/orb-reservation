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
  booked: {
    label: "Booked",
    title: "You're booked.",
    titleHandle: (handle: string) => `You're booked, @${handle}.`,
    requestTitle: "Request sent.",
    requestBody: (name: string) =>
      `${name} confirms within 24 h by email or Instagram.`,
    sentTo: (email: string) => `We sent the details to ${email}.`,
    linkLabel: "Your booking link",
    linkBody: (name: string) =>
      `Change or cancel here until 24 h before. ${name} will DM you on Instagram too.`,
    saveLink: "Save this, it's your only link.",
    screenshotTip: "Tip: screenshot this screen.",
    addGoogle: "Add to Google Calendar",
    addOther: "Apple / other calendar",
    reminderAsk: "Want a reminder the day before?",
    reminderAdd: "Add",
    reminderAdded: "Done. We'll email you the day before.",
  },
  myBooking: {
    label: "My booking",
    withStylist: (service: string, name: string) => `${service} with ${name}`,
    bookedFor: (name: string) => `Booked for ${name}`,
    changeTime: "Change time",
    cancel: "Cancel booking",
    canChangeUntil: (when: string) =>
      `You can change or cancel here until ${when}.`,
    tooLate: (name: string) =>
      `Less than 24 h to go. Please message ${name} on Instagram.`,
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
  privacy: {
    title: "What we keep",
  },
} as const;

export type Messages = typeof en;
export const t = en;
