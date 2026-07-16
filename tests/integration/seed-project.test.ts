import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, afterEach, beforeEach } from 'vitest'

import { seedProject } from '../../scripts/seed-project.js'
import { PROJECT_SUBDIRS } from '../../src/lib/paths.js'

let tmpBase: string
let originalMediaVaultPath: string | undefined

beforeEach(async () => {
  originalMediaVaultPath = process.env.MEDIAVAULT_PATH
  tmpBase = await mkdtemp(join(tmpdir(), 'media-tagger-seed-project-'))
  process.env.MEDIAVAULT_PATH = tmpBase
})

afterEach(async () => {
  if (originalMediaVaultPath === undefined) {
    delete process.env.MEDIAVAULT_PATH
  } else {
    process.env.MEDIAVAULT_PATH = originalMediaVaultPath
  }
  await rm(tmpBase, { recursive: true, force: true })
})

describe('seedProject — directory skeleton (always runs, no DB needed)', () => {
  it('creates exactly the 6 canonical subdirectories', async () => {
    const result = await seedProject({
      slug: 'europe-2026',
      client: 'personal',
      title: 'Europe 2026',
    })

    expect(result.paths.slug).toBe('europe-2026')
    expect(result.paths.base).toBe(join(tmpBase, 'europe-2026'))

    const entries = (await readdir(result.paths.base, { withFileTypes: true }))
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()

    expect(entries).toEqual([...PROJECT_SUBDIRS].sort())
    expect(entries).toHaveLength(6)
  })

  it('is idempotent — a second call creates no new directories', async () => {
    await seedProject({ slug: 'asi-behind-the-range', client: 'asi', title: 'Behind the Range' })
    const base = join(tmpBase, 'asi-behind-the-range')
    const firstRun = (await readdir(base, { withFileTypes: true }))
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()

    // Second call, same slug
    const result = await seedProject({ slug: 'asi-behind-the-range', client: 'asi', title: 'Behind the Range' })

    const secondRun = (await readdir(result.paths.base, { withFileTypes: true }))
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()

    expect(secondRun).toEqual(firstRun)
    expect(secondRun).toHaveLength(6)
  })

  it('reports dbStatus "skipped" when DATABASE_URL is unset', async () => {
    const originalDatabaseUrl = process.env.DATABASE_URL
    delete process.env.DATABASE_URL

    try {
      const result = await seedProject({ slug: 'no-db-project', client: 'test', title: 'No DB' })
      expect(result.dbStatus).toBe('skipped')
      expect(result.project).toBeNull()
    } finally {
      if (originalDatabaseUrl !== undefined) process.env.DATABASE_URL = originalDatabaseUrl
    }
  })
})

// DB-touching half: only runs when a real DATABASE_URL is available (e.g. a
// Neon branch in CI/dev). Skipped by default in the keyless local/CI gate.
describe.skipIf(!process.env.DATABASE_URL)('seedProject — DB upsert (requires DATABASE_URL)', () => {
  it('upserts the projects row by slug idempotently (no duplicate rows on re-run)', async () => {
    const slug = `test-seed-project-${Date.now()}`

    const first = await seedProject({ slug, client: 'test-client', title: 'First Title' })
    expect(first.dbStatus).toBe('seeded')
    expect(first.project?.slug).toBe(slug)
    const firstId = first.project?.id

    const second = await seedProject({ slug, client: 'test-client', title: 'Updated Title' })
    expect(second.dbStatus).toBe('seeded')
    expect(second.project?.id).toBe(firstId) // same row, not a new one
    expect(second.project?.title).toBe('Updated Title') // upsert applied the update
  })
})
