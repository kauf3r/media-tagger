// Drizzle pg-core schema for media-tagger.
//
// Derived from the M1 plan (do-we-have-a-tender-snowflake.md, "M1" section,
// step 1) plus the de-facto spec baked into the existing (currently-broken)
// Prisma-era actions:
//   - src/app/actions/library.ts   -> deviceFamily / deliverable / consent
//                                      enum VALUES, and asset filter/sort shape
//   - src/app/actions/tags.ts      -> tags + assetTags join shape
//
// Enum values were NOT invented: `deliverable` and `consent` are lifted
// verbatim from the zod schemas in library.ts; `deviceFamily` is lifted from
// DEVICE_DETECTION.md's "Current Detection Patterns" reference block (the
// four families the existing detectDevice() logic already returns), plus an
// `unknown` fallback the same doc calls out for anything else (e.g. future
// photogrammetry exports).
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

// From DEVICE_DETECTION.md's detectDevice() reference implementation:
// 'mavic' (DJI Mavic 4 Pro), 'mini3' (DJI Mavic Mini 3 Pro), 'gopro', 'iphone'.
// 'unknown' added as the documented fallback family for anything undetected
// (e.g. photogrammetry exports, which the doc flags as "likely detected as
// 'unknown' - needs new category").
export const deviceFamilyEnum = pgEnum('device_family', [
  'mavic',
  'mini3',
  'gopro',
  'iphone',
  'unknown',
]);

// From library.ts UpdateAssetSchema / BatchUpdateSchema:
// z.enum(['b_roll', 'hero', 'mapping', 'social', 'other'])
export const deliverableEnum = pgEnum('deliverable', [
  'b_roll',
  'hero',
  'mapping',
  'social',
  'other',
]);

// From library.ts UpdateAssetSchema / BatchUpdateSchema:
// z.enum(['ok', 'restricted', 'unknown'])
export const consentEnum = pgEnum('consent', ['ok', 'restricted', 'unknown']);

// M1 plan line 52: projects.visibility 'local'|'team', default 'local' (M5 hook).
export const visibilityEnum = pgEnum('visibility', ['local', 'team']);

// ---------------------------------------------------------------------------
// projects
// ---------------------------------------------------------------------------

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    client: text('client'),
    title: text('title').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),

    // Bookings -> projects (M1 plan §"Bookings → projects"): OfficeRnD booking
    // reference + asi compliance_flights UUID. Both optional — a project can
    // be seeded standalone or minted from a booking.
    bookingId: text('booking_id'),
    flightId: uuid('flight_id'),

    // M5 hooks: wired now, unused until the team backend (Better Auth) lands.
    ownerId: text('owner_id'),
    visibility: visibilityEnum('visibility').notNull().default('local'),
  },
  (table) => [uniqueIndex('projects_slug_idx').on(table.slug)],
);

// ---------------------------------------------------------------------------
// assets
// ---------------------------------------------------------------------------

export const assets = pgTable(
  'assets',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    // Baseline identity fields not called out by name in the plan's
    // system/operational/quality grouping but required for any asset row
    // (every ingest writes a filename + extension; width/height are cheap
    // EXIF-derived metadata the library UI already expects per
    // library.ts's LibraryResult shape). Flagged as an addition in the
    // handoff report.
    filename: text('filename').notNull(),
    ext: text('ext').notNull(),
    width: integer('width'),
    height: integer('height'),

    // --- system (device/capture) ---
    deviceFamily: deviceFamilyEnum('device_family').notNull().default('unknown'),
    deviceModel: text('device_model'),
    captureType: text('capture_type').notNull(), // 'photo' | 'video' — free text, no enum specified in the plan
    hasGps: boolean('has_gps').notNull().default(false),
    gpsLat: doublePrecision('gps_lat'),
    gpsLng: doublePrecision('gps_lng'),
    durationS: doublePrecision('duration_s'),
    codec: text('codec'),
    bitrateKbps: integer('bitrate_kbps'),
    capturedAt: timestamp('captured_at', { withTimezone: true }),

    // --- operational ---
    project: text('project').notNull(),
    client: text('client'),
    pilot: text('pilot'),
    payload: text('payload'),
    missionId: text('mission_id'),
    locationName: text('location_name'),
    consent: consentEnum('consent'),
    deliverable: deliverableEnum('deliverable'),
    notes: text('notes'),

    // --- quality ---
    keeper: boolean('keeper').notNull().default(false),
    featured: boolean('featured').notNull().default(false),
    needsColor: boolean('needs_color').notNull().default(false),
    needsSync: boolean('needs_sync').notNull().default(false),

    // Idempotent re-ingest key.
    sha1: text('sha1').notNull(),

    // Derivative/local paths (relative to MediaVault/{project}/...).
    rawPath: text('raw_path'),
    proxyPath: text('proxy_path'),
    thumbnailPath: text('thumbnail_path'),
    stillPath: text('still_path'),

    // Live Photo pairing: points at the paired asset's id (still <-> .MOV).
    livePhotoPeer: uuid('live_photo_peer'),

    // --- M5 hooks: wired-but-unused until team review workflow ships ---
    uploadedById: text('uploaded_by_id'),
    reviewedById: text('reviewed_by_id'),
    reviewState: text('review_state'),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('assets_sha1_idx').on(table.sha1),
    // M1 plan line 53: index on (project, client) for library filtering.
    index('assets_project_client_idx').on(table.project, table.client),
  ],
);

// ---------------------------------------------------------------------------
// tags + assetTags (required by src/app/actions/tags.ts)
// ---------------------------------------------------------------------------

export const tags = pgTable(
  'tags',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    color: text('color'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('tags_name_idx').on(table.name)],
);

export const assetTags = pgTable(
  'asset_tags',
  {
    assetId: uuid('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Composite PK doubles as the "skipDuplicates" uniqueness tags.ts relies on
    // when applying tags to assets.
    primaryKey({ columns: [table.assetId, table.tagId] }),
  ],
);
