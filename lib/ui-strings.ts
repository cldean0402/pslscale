// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Chrome
  skipToContent: "Skip to content",
  brandTagline: "On-device PSL face rating",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  navHome: "PSL Scale",
  footerBuiltWith: "Built with Shipsite",

  // Tool — input
  toolInputLabel: "Photo to measure",
  toolInputHelp: "One straight-on photo, evenly lit. JPG, PNG or WebP up to 10 MB.",
  uploadChoose: "Choose a photo",
  uploadChange: "Choose a different photo",
  uploadWellEmpty: "Drop a photo here, or choose one",
  scanReady: "Scan this photo",
  scanNotReady: "Choose a photo to scan",
  scanWorking: "Measuring…",
  sampleButton: "Scan the sample photo",
  sampleHint: "A real public-domain portrait, measured on your device like your own.",
  sampleCredit: "Sample photo: official White House portrait by Adam Schultz, public domain.",
  sampleFileName: "Sample portrait (public domain)",

  // Tool — progress (role=progressbar, one bar for the whole job)
  progressLabel: "Scanning progress",
  stageEngine: "Loading the face-landmark engine…",
  stageMeasure: "Reading 478 landmarks…",
  stageScore: "Comparing with the PSL scale…",

  // Tool — result
  outputLabel: "Your scan result",
  scoreAria: "PSL score on the 0 to 8 scale",
  scoreUnit: "out of 8",
  tierLabel: "Tier",
  dimensionsHeading: "The four measurements",
  symmetryLabel: "Symmetry",
  harmonyLabel: "Harmony",
  dimensionEyeSpacing: "Eye spacing ratio",
  dimensionCanthal: "Canthal tilt",
  dimensionMidface: "Midface ratio",
  dimensionJawline: "Jawline angle",
  descEyeSpacing: "Inner-corner distance over eye width — 1.0 is the classical ideal.",
  descCanthal: "Outer corner height against the inner corner — a positive tilt sits above.",
  descMidface: "Pupil-to-nose-base height over interpupillary distance — 1.0 is balanced.",
  descJawline: "Angle at the jaw corner, ramus against mandible — 100–110° reads tapered.",
  verdictNearIdeal: "Near ideal",
  verdictEyeNarrow: "Narrow-set",
  verdictEyeWide: "Wide-set",
  verdictTiltNegative: "Negative tilt",
  verdictTiltNeutral: "Neutral",
  verdictTiltPositive: "Positive tilt",
  verdictMidfaceLong: "Long midface",
  verdictMidfaceBalanced: "Balanced",
  verdictMidfaceShort: "Short midface",
  verdictJawSharp: "Sharp taper",
  verdictJawTypical: "Typical",
  verdictJawSoft: "Soft taper",
  idealEyeSpacing: "ideal 1.00",
  idealMidface: "ideal 1.00",
  rescan: "Scan another photo",

  // Tool — errors (each names its fix)
  errorNoFace: "No face detected",
  errorNoFaceFix: "Use a straight-on photo where the whole face is visible, in even light.",
  errorTooLarge: "This file is over 10 MB. Trim it or pick a smaller one.",
  errorFileType: "That file is not a JPG, PNG or WebP photo.",
  errorEngine: "The face-landmark engine could not load. Check your connection and try again.",
  errorUnknown: "The scan could not finish. Try another photo.",
  retry: "Try again",

  // Tool — privacy note
  privacyNote:
    "Your photo is measured in your browser and never uploaded. The first scan fetches the face-landmark engine (about 19 MB, then cached); the photo itself never leaves your device.",

  // Result actions
  downloadCard: "Save the score card",

  // Deep Report offer (the pricing contract's entry offer: deep-monthly, $1 first month)
  offerTitle: "Want every number explained in writing?",
  offerBullet1: "A written Deep Report on this scan: what each measurement means and what would move it.",
  offerBullet2: "30 reports a month, written from the numbers your scan measured — your photo still never uploads.",
  offerBullet3: "$1 for your first month, new customers only.",
  offerButton: "Get Deep Reports — $1 first month",
  offerTerms: "then $6 a month. Cancel anytime.",
  offerWorkaround: "Free scans stay free: the score, the tier and every ratio above need no account.",

  // Free-first launch: plans are named on the pricing page, nothing is on sale.
  comingSoon: "Coming soon",
  plansFreeNote: "Checkout is not open yet. Today the whole scan — the score, the tier and every ratio — is free, with no account.",
  scanLimitNote: "That's today's 30 free scans. Measuring stays on your device and keeps working; the count resets at midnight UTC.",

  // Contact form
  toolFrameLabel: "On-device PSL face scan",
  contactEmailLabel: "Your email",
  contactMessageLabel: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Message sent — replies go to the email you gave.",
  contactError: "That did not go through. Check your connection and try again.",
  contactInvalid: "Add your email and a short message first.",
  faqTitle: "Common questions",

  // Closing echo
  closingTitle: "Score a photo in your browser",
  closingLine: "One photo, one scan, the score and every ratio on this page — no account, no upload.",
  closingAction: "Scan a photo now",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
