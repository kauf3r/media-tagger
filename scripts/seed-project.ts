#!/usr/bin/env -S pnpm tsx
// Seed (or re-seed) a media-tagger project: creates the MediaVault directory
// skeleton and upserts the corresponding `projects` row.
//
// Usage:
//   pnpm tsx scripts/seed-project.ts <slug> --client <c> --title <t> [--booking-id <id>] [--flight-id <uuid>]
//
// Idempotent: re-running with the same slug creates no new directories (the
// skeleton mkdir is recursive/idempotent) and no new DB row (upsert by the
// unique `slug` column updates the existing row in place).
//
// If DATABASE_URL is unset, getDb() returns null — this is a normal, expected
// path (per src/db/client.ts's contract), not an error: the directory
// skeleton is still created, the DB step is skipped, and the script exits 0.

import { ensureMediaVaultDirectories, type MediaVaultPaths } from '../src/lib/paths.js'
import { getDb } from '../src/db/client.js'
import { projects } from '../src/db/schema.js'

export interface SeedProjectInput {
  slug: string
  client: string
  title: string
  bookingId?: string
  flightId?: string
}

export interface SeedProjectResult {
  paths: MediaVaultPaths
  dbStatus: 'seeded' | 'skipped'
  project: {
    id: string
    slug: string
    client: string | null
    title: string
    bookingId: string | null
    flightId: string | null
  } | null
}

export async function seedProject(input: SeedProjectInput): Promise<SeedProjectResult> {
  const { slug, client, title, bookingId, flightId } = input

  const paths = await ensureMediaVaultDirectories(slug)

  const db = getDb()
  if (!db) {
    return { paths, dbStatus: 'skipped', project: null }
  }

  const values = {
    slug,
    client,
    title,
    bookingId: bookingId ?? null,
    flightId: flightId ?? null,
  }

  const rows = await db
    .insert(projects)
    .values(values)
    .onConflictDoUpdate({
      target: projects.slug,
      set: {
        client: values.client,
        title: values.title,
        bookingId: values.bookingId,
        flightId: values.flightId,
      },
    })
    .returning()

  const row = rows[0]
  const project = row
    ? {
        id: row.id,
        slug: row.slug,
        client: row.client,
        title: row.title,
        bookingId: row.bookingId,
        flightId: row.flightId,
      }
    : null

  return { paths, dbStatus: 'seeded', project }
}

interface ParsedArgs {
  slug?: string
  flags: Record<string, string>
}

function parseArgs(argv: string[]): ParsedArgs {
  const [slug, ...rest] = argv
  const flags: Record<string, string> = {}

  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]
    if (arg?.startsWith('--')) {
      const key = arg.slice(2)
      const value = rest[i + 1]
      if (value !== undefined) {
        flags[key] = value
        i++
      }
    }
  }

  return { slug, flags }
}

function printUsage(): void {
  console.error(
    'Usage: pnpm tsx scripts/seed-project.ts <slug> --client <c> --title <t> [--booking-id <id>] [--flight-id <uuid>]'
  )
}

async function main(): Promise<void> {
  const { slug, flags } = parseArgs(process.argv.slice(2))

  if (!slug || !flags.client || !flags.title) {
    printUsage()
    process.exit(1)
  }

  const result = await seedProject({
    slug,
    client: flags.client,
    title: flags.title,
    bookingId: flags['booking-id'],
    flightId: flags['flight-id'],
  })

  console.log(`MediaVault skeleton ready: ${result.paths.base}`)

  if (result.dbStatus === 'skipped') {
    console.log('DATABASE_URL unset — skipped DB upsert, dirs created')
  } else {
    console.log(`Project row upserted: ${result.project?.id} (slug: ${slug})`)
  }

  console.log(`Export target: ${result.paths.outputs}`)
}

// Only run the CLI when this file is executed directly (`pnpm tsx
// scripts/seed-project.ts ...`), not when imported (e.g. by the integration
// test importing `seedProject`).
const isMainModule = process.argv[1] != null && import.meta.url === `file://${process.argv[1]}`

if (isMainModule) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('seed-project failed:', error)
      process.exit(1)
    })
}

