import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  bigint,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Better Auth tables (property names must match Better Auth's model)  */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  twoFactorEnabled: boolean().default(false),
  // App-specific profile fields (Better Auth additionalFields)
  locale: text().notNull().default("de"),
  role: text().notNull().default("user"),
  keepScanImages: boolean().notNull().default(false),
  storeHolderData: boolean().notNull().default(false),
  emailReminders: boolean().notNull().default(true),
  pushReminders: boolean().notNull().default(true),
  // Partner offers (docs/AFFILIATE.md)
  offersInApp: boolean().notNull().default(true),
  /** Consent to partner offers by email (UWG Art. 3 Abs. 1 lit. o); off unless the user opted in. */
  offersEmail: boolean().notNull().default(false),
  offersEmailConsentAt: timestamp({ withTimezone: true }),
  /** When the user last saw the consent question (registration, prompt or settings). Null: never asked. */
  offersEmailAskedAt: timestamp({ withTimezone: true }),
  offersDataSharing: text().notNull().default("ask"), // ask | always | never
});

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index().on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.identifier)],
);

export const twoFactor = pgTable(
  "two_factor",
  {
    id: text().primaryKey(),
    secret: text().notNull(),
    backupCodes: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean().default(true),
    failedVerificationCount: integer().default(0),
    lockedUntil: timestamp({ withTimezone: true }),
  },
  (t) => [index().on(t.userId), index().on(t.secret)],
);

export const rateLimit = pgTable("rate_limit", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});

/* ------------------------------------------------------------------ */
/* App tables                                                          */
/* ------------------------------------------------------------------ */

export const subscription = pgTable("subscription", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text()
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  plan: text().notNull().default("free"), // free | plus | pro
  status: text().notNull().default("active"), // active | trialing | past_due | canceled | incomplete
  interval: text(), // month | year
  stripeCustomerId: text().unique(),
  stripeSubscriptionId: text().unique(),
  currentPeriodEnd: timestamp({ withTimezone: true }),
  cancelAtPeriodEnd: boolean().notNull().default(false),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const vehicle = pgTable(
  "vehicle",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    nickname: text(),
    vehicleType: text().notNull().default("pw"),
    fuelType: text(),
    photoKey: text(),
    photoSizeBytes: integer().notNull().default(0),

    // Fahrzeugausweis fields (numbers refer to the official field numbers)
    plateCanton: text(), // 15
    plateNumber: text(), // 15
    specialUse: text(), // 17
    stammnummer: text(), // 18
    vehicleCategory: text(), // 19
    makeModel: text(), // 21
    vin: text(), // 23
    typeApproval: text(), // 24
    bodyType: text(), // 25
    color: text(), // 26
    seatsTotal: integer(), // 27
    seatsFront: integer(), // 27
    curbWeightKg: integer(), // 30
    trailerLoadKg: integer(), // 31
    payloadKg: integer(), // 32
    grossWeightKg: integer(), // 33
    trainWeightKg: integer(), // 35
    firstRegistration: date(), // 36
    displacementCcm: integer(), // 37
    issueCanton: text(), // 38
    issueDate: date(), // 38
    lastInspectionDate: date(), // 39
    lastInspectionCanton: text(), // 39
    roofLoadKg: integer(), // 55
    emissionCode: text(), // 72
    powerKw: numeric({ precision: 7, scale: 1 }), // 76
    powerToWeight: numeric({ precision: 6, scale: 3 }), // 78

    registrationSource: text().notNull().default("manual"), // manual | scan
    registrationVerifiedAt: timestamp({ withTimezone: true }),
    rawFields: jsonb().$type<Record<string, string>>(),

    // Dates for reminders
    nextInspectionDate: date(), // from the canton's Aufgebot (overrides calculation)
    insuranceRenewalDate: date(),
    insuranceNoticeMonths: integer(),
    leasingStartDate: date(),
    leasingEndDate: date(),
    leasingKmPerYear: integer(), // contract km budget per year
    leasingStartKm: integer(), // odometer at handover
    leasingExcessChfPerKm: numeric({ precision: 6, scale: 3 }), // price per excess km
    insuranceCompany: text(),
    insuranceCoverage: text(), // liability | partial | full
    insurancePremiumChf: numeric({ precision: 10, scale: 2 }),

    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId)],
);

export const holderData = pgTable("holder_data", {
  id: uuid().primaryKey().defaultRandom(),
  vehicleId: uuid()
    .notNull()
    .unique()
    .references(() => vehicle.id, { onDelete: "cascade" }),
  ciphertext: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const reminder = pgTable(
  "reminder",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid().references(() => vehicle.id, { onDelete: "cascade" }),
    type: text().notNull(), // mfk | vignette | insurance | service | tires | leasing | custom
    title: text(),
    dueDate: date().notNull(),
    leadDays: integer().notNull().default(14),
    repeat: text().notNull().default("none"), // none | yearly | semiannual
    notes: text(),
    autoManaged: boolean().notNull().default(false),
    status: text().notNull().default("open"), // open | done
    notifiedForDueDate: date(),
    lastNotifiedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId), index().on(t.vehicleId), index().on(t.dueDate)],
);

export const document = pgTable(
  "document",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    category: text().notNull(),
    title: text().notNull(),
    fileKey: text().notNull(),
    fileName: text().notNull(),
    mimeType: text().notNull(),
    sizeBytes: integer().notNull(),
    documentDate: date(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId), index().on(t.vehicleId)],
);

export const costEntry = pgTable(
  "cost_entry",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    category: text().notNull(),
    amountChf: numeric({ precision: 10, scale: 2 }).notNull(),
    date: date().notNull(),
    odometerKm: integer(),
    note: text(),
    /** Receipt kept as a document (Beleg-Scan) */
    documentId: uuid().references(() => document.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.vehicleId), index().on(t.userId), index().on(t.documentId)],
);

export const fuelEntry = pgTable(
  "fuel_entry",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    date: date().notNull(),
    quantity: numeric({ precision: 8, scale: 2 }).notNull(),
    unit: text().notNull().default("l"), // l | kwh
    totalChf: numeric({ precision: 10, scale: 2 }).notNull(),
    odometerKm: integer().notNull(),
    fullTank: boolean().notNull().default(true),
    note: text(),
    /** Receipt kept as a document (Beleg-Scan) */
    documentId: uuid().references(() => document.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.vehicleId), index().on(t.userId), index().on(t.documentId)],
);

export const odometerEntry = pgTable(
  "odometer_entry",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    date: date().notNull(),
    km: integer().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.vehicleId), index().on(t.userId)],
);

/** Service book: service, repairs, tyre changes, inspections. An amount lives in the linked cost entry. */
export const serviceEntry = pgTable(
  "service_entry",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    kind: text().notNull(), // service | repair | tires | inspection | bodywork | other
    date: date().notNull(),
    odometerKm: integer(),
    workshop: text(),
    work: text(),
    costEntryId: uuid().references(() => costEntry.id, { onDelete: "set null" }),
    tireSetId: uuid().references((): AnyPgColumn => tireSet.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.vehicleId), index().on(t.userId), index().on(t.costEntryId)],
);

/** A set of tyres (summer, winter or all-season) with storage place and wear. */
export const tireSet = pgTable(
  "tire_set",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    season: text().notNull(), // summer | winter | allseason
    label: text(), // make and model, e.g. "Michelin Alpin 6"
    size: text(), // e.g. "205/55 R16 91H"
    dot: text(), // production week and year, e.g. "2321"
    treadMm: numeric({ precision: 3, scale: 1 }),
    treadMeasuredAt: date(),
    storage: text(),
    mounted: boolean().notNull().default(false),
    notes: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.vehicleId), index().on(t.userId)],
);

export const scanJob = pgTable(
  "scan_job",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid().references(() => vehicle.id, { onDelete: "set null" }),
    kind: text().notNull().default("registration"), // registration | receipt | serviceInvoice | policy | mfkNotice
    status: text().notNull().default("processing"), // processing | done | failed | confirmed | discarded
    imageKey: text(),
    provider: text().notNull(),
    model: text(),
    result: jsonb().$type<Record<string, unknown>>(),
    confidence: jsonb().$type<Record<string, number>>(),
    issues: jsonb().$type<Array<{ field: string; level: string; code: string }>>(),
    corrections: jsonb().$type<string[]>(),
    holderDetected: boolean().notNull().default(false),
    inputTokens: integer(),
    outputTokens: integer(),
    costUsd: numeric({ precision: 10, scale: 5 }),
    durationMs: integer(),
    error: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId), index().on(t.createdAt), index().on(t.vehicleId)],
);

export const pushSubscription = pgTable("push_subscription", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  endpoint: text().notNull().unique(),
  p256dh: text().notNull(),
  auth: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

/**
 * Secret calendar link (ICS) with the user's open reminders. The token is the only
 * credential; it grants read access to data the database holds anyway, so it is stored as is.
 */
export const calendarFeed = pgTable("calendar_feed", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  token: text().notNull().unique(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  lastFetchedAt: timestamp({ withTimezone: true }),
});

/**
 * Household sharing: people who use a vehicle together with its owner. Members record
 * fuel, costs, service and documents; the data stays the owner's (quota, export, deletion).
 */
export const vehicleMember = pgTable(
  "vehicle_member",
  {
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.vehicleId, t.userId] }), index().on(t.userId)],
);

/** Open invitation to a vehicle, sent by email. Only the hash of the token is stored. */
export const vehicleInvite = pgTable(
  "vehicle_invite",
  {
    id: uuid().primaryKey().defaultRandom(),
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    invitedBy: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    email: text().notNull(),
    tokenHash: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.vehicleId), uniqueIndex().on(t.vehicleId, t.email)],
);

export const emailOutbox = pgTable("email_outbox", {
  id: uuid().primaryKey().defaultRandom(),
  to: text().notNull(),
  subject: text().notNull(),
  html: text().notNull(),
  text: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const appRateLimit = pgTable("app_rate_limit", {
  key: text().primaryKey(),
  count: integer().notNull(),
  windowStart: timestamp({ withTimezone: true }).notNull(),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text(),
    action: text().notNull(),
    meta: jsonb().$type<Record<string, unknown>>(),
    ip: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId), index().on(t.createdAt)],
);

export const contactMessage = pgTable("contact_message", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  email: text().notNull(),
  message: text().notNull(),
  /** Set when the sender was logged in; plan at the time of sending decides the priority. */
  userId: text().references(() => user.id, { onDelete: "set null" }),
  plan: text(),
  priority: boolean().notNull().default(false),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Vehicle dossier and share link (Plus/Pro)                            */
/* ------------------------------------------------------------------ */

/**
 * What the owner wants to show in the PDF dossier and on the public page behind the
 * share link. One row per vehicle, created on first save. Personal identifiers (plate,
 * Stammnummer, VIN) and costs are off by default.
 */
export const vehicleListing = pgTable(
  "vehicle_listing",
  {
    vehicleId: uuid()
      .primaryKey()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    askingPriceChf: integer(),
    description: text(),
    contactName: text(),
    contactPhone: text(),
    contactEmail: text(),
    showPhoto: boolean().notNull().default(true),
    showPlate: boolean().notNull().default(false),
    showIdentifiers: boolean().notNull().default(false),
    showHistory: boolean().notNull().default(true),
    showOdometer: boolean().notNull().default(true),
    showConsumption: boolean().notNull().default(true),
    showCosts: boolean().notNull().default(false),
    /** Capability token of the public page; null = no active link. */
    shareToken: text().unique(),
    shareCreatedAt: timestamp({ withTimezone: true }),
    shareViews: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId)],
);

/* ------------------------------------------------------------------ */
/* Partner offers (affiliate, docs/AFFILIATE.md)                        */
/* ------------------------------------------------------------------ */

/** One click on a partner offer. The id goes to the partner as sub-ID; nothing else identifies the user. */
export const offerClick = pgTable(
  "offer_click",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text().references(() => user.id, { onDelete: "set null" }),
    vehicleId: uuid().references(() => vehicle.id, { onDelete: "set null" }),
    partnerId: text().notNull(),
    placement: text().notNull(), // vehicle_card | reminder | dashboard | email
    locale: text().notNull(),
    dataShared: boolean().notNull().default(false),
    /** Names of the fields handed to the partner (never their values). */
    sharedFields: jsonb().$type<string[]>(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId), index().on(t.vehicleId), index().on(t.createdAt)],
);

/** A lead or sale reported by the partner (postback or report). */
export const offerConversion = pgTable(
  "offer_conversion",
  {
    id: uuid().primaryKey().defaultRandom(),
    clickId: uuid().references(() => offerClick.id, { onDelete: "set null" }),
    partnerId: text().notNull(),
    /** Transaction id from the partner; unique per partner, so repeated reports update instead of duplicating. */
    externalId: text().notNull(),
    type: text().notNull(), // lead | sale
    status: text().notNull().default("pending"), // pending | approved | rejected | paid
    commissionChf: numeric({ precision: 10, scale: 2 }),
    currency: text(),
    amountOriginal: numeric({ precision: 10, scale: 2 }),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    raw: jsonb().$type<Record<string, string>>(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex().on(t.partnerId, t.externalId), index().on(t.clickId), index().on(t.occurredAt)],
);

/** «Nicht jetzt» and answered «Gewechselt?» questions, per vehicle. */
export const offerDismissal = pgTable(
  "offer_dismissal",
  {
    vehicleId: uuid()
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text().notNull(), // window | switch_prompt
    until: date().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.vehicleId, t.kind] }), index().on(t.userId)],
);

/** Daily impression counters without any personal reference (for the click rate). */
export const offerImpressionDaily = pgTable(
  "offer_impression_daily",
  {
    day: date().notNull(),
    partnerId: text().notNull(),
    placement: text().notNull(),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.partnerId, t.placement] })],
);

/**
 * Cache of ASTRA type data (open data, no personal reference), keyed by type approval number.
 * entries is null when ASTRA has no file for the number.
 */
export const typeDataCache = pgTable("type_data_cache", {
  number: text().primaryKey(),
  entries: jsonb().$type<Array<Record<string, unknown>>>(),
  fetchedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof user.$inferSelect;
export type Vehicle = typeof vehicle.$inferSelect;
export type NewVehicle = typeof vehicle.$inferInsert;
export type Reminder = typeof reminder.$inferSelect;
export type DocumentRow = typeof document.$inferSelect;
export type CostEntry = typeof costEntry.$inferSelect;
export type FuelEntry = typeof fuelEntry.$inferSelect;
export type ScanJob = typeof scanJob.$inferSelect;
export type Subscription = typeof subscription.$inferSelect;
export type OfferClick = typeof offerClick.$inferSelect;
export type OfferConversion = typeof offerConversion.$inferSelect;
