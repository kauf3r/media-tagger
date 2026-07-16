import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  cleanupEmptyDirectories,
  ensureMediaVaultDirectories,
  generateDerivativePaths,
  generateMediaVaultPaths,
  getMediaVaultBasePath,
  getProjectSize,
  getRelativeExportPaths,
  PROJECT_SUBDIRS,
  validateProjectDirectory,
} from '../../src/lib/paths.js'

let tmpBase: string
let originalEnv: string | undefined

beforeEach(async () => {
  originalEnv = process.env.MEDIAVAULT_PATH
  tmpBase = await mkdtemp(join(tmpdir(), 'media-tagger-paths-'))
  process.env.MEDIAVAULT_PATH = tmpBase
})

afterEach(async () => {
  if (originalEnv === undefined) {
    delete process.env.MEDIAVAULT_PATH
  } else {
    process.env.MEDIAVAULT_PATH = originalEnv
  }
  await rm(tmpBase, { recursive: true, force: true })
})

describe('getMediaVaultBasePath', () => {
  it('returns the MEDIAVAULT_PATH env var when set', () => {
    expect(getMediaVaultBasePath()).toBe(tmpBase)
  })

  it('falls back to a default under the home directory when unset', () => {
    delete process.env.MEDIAVAULT_PATH
    const result = getMediaVaultBasePath()
    expect(result.endsWith('MediaVault')).toBe(true)
  })
})

describe('generateMediaVaultPaths', () => {
  it('returns all six subdir paths rooted at the base path + slug', () => {
    const paths = generateMediaVaultPaths('europe-2026')
    expect(paths.base).toBe(join(tmpBase, 'europe-2026'))
    expect(paths.raw).toBe(join(tmpBase, 'europe-2026', 'raw'))
    expect(paths.proxies).toBe(join(tmpBase, 'europe-2026', 'proxies'))
    expect(paths.thumbnails).toBe(join(tmpBase, 'europe-2026', 'thumbnails'))
    expect(paths.stillsOptimized).toBe(join(tmpBase, 'europe-2026', 'stills_optimized'))
    expect(paths.crops).toBe(join(tmpBase, 'europe-2026', 'crops'))
    expect(paths.outputs).toBe(join(tmpBase, 'europe-2026', 'outputs'))
  })

  it('does not touch the filesystem', () => {
    generateMediaVaultPaths('never-created')
    expect(existsSync(join(tmpBase, 'never-created'))).toBe(false)
  })
})

describe('generateDerivativePaths', () => {
  it('derives thumbnail/proxy/stillOptimized paths from a normalized filename', () => {
    const derived = generateDerivativePaths(
      'europe-2026',
      '20260716_143200Z_iphone_europe-2026_0001.heic'
    )
    expect(derived.thumbnail).toBe(
      join(tmpBase, 'europe-2026', 'thumbnails', '20260716_143200Z_iphone_europe-2026_0001_thumb.jpg')
    )
    expect(derived.proxy).toBe(
      join(tmpBase, 'europe-2026', 'proxies', '20260716_143200Z_iphone_europe-2026_0001_proxy.mp4')
    )
    expect(derived.stillOptimized).toBe(
      join(tmpBase, 'europe-2026', 'stills_optimized', '20260716_143200Z_iphone_europe-2026_0001.jpg')
    )
  })
})

describe('ensureMediaVaultDirectories', () => {
  it('creates all six subdirectories on disk', async () => {
    const paths = await ensureMediaVaultDirectories('europe-2026')
    for (const subdir of PROJECT_SUBDIRS) {
      const key = subdir === 'stills_optimized' ? 'stillsOptimized' : (subdir as keyof typeof paths)
      expect(existsSync(paths[key as keyof typeof paths] as string)).toBe(true)
    }
  })

  it('is idempotent — calling twice does not throw', async () => {
    await ensureMediaVaultDirectories('europe-2026')
    await expect(ensureMediaVaultDirectories('europe-2026')).resolves.toBeDefined()
  })

  it('preserves existing files on a second call', async () => {
    const paths = await ensureMediaVaultDirectories('europe-2026')
    const marker = join(paths.raw, 'marker.txt')
    await writeFile(marker, 'hello')
    await ensureMediaVaultDirectories('europe-2026')
    expect(existsSync(marker)).toBe(true)
  })
})

describe('getRelativeExportPaths', () => {
  it('builds a forward-slash relative path per subdir type', () => {
    for (const subdir of PROJECT_SUBDIRS) {
      const rel = getRelativeExportPaths('europe-2026', 'file.jpg', subdir)
      expect(rel).toBe(`europe-2026/${subdir}/file.jpg`)
    }
  })
})

describe('validateProjectDirectory', () => {
  it('reports invalid with all subdirs missing when the project does not exist', async () => {
    const result = await validateProjectDirectory('nonexistent')
    expect(result.valid).toBe(false)
    expect(result.missing).toEqual([...PROJECT_SUBDIRS])
  })

  it('reports valid once the full skeleton exists', async () => {
    await ensureMediaVaultDirectories('europe-2026')
    const result = await validateProjectDirectory('europe-2026')
    expect(result).toEqual({ valid: true, missing: [] })
  })

  it('reports the specific missing subdir', async () => {
    const paths = await ensureMediaVaultDirectories('europe-2026')
    await rm(paths.crops, { recursive: true, force: true })
    const result = await validateProjectDirectory('europe-2026')
    expect(result.valid).toBe(false)
    expect(result.missing).toEqual(['crops'])
  })
})

describe('getProjectSize', () => {
  it('returns 0 for a nonexistent project', async () => {
    expect(await getProjectSize('nonexistent')).toBe(0)
  })

  it('sums file sizes recursively across subdirectories', async () => {
    const paths = await ensureMediaVaultDirectories('europe-2026')
    await writeFile(join(paths.raw, 'a.bin'), Buffer.alloc(100))
    await writeFile(join(paths.thumbnails, 'b.bin'), Buffer.alloc(50))
    expect(await getProjectSize('europe-2026')).toBe(150)
  })
})

describe('cleanupEmptyDirectories', () => {
  it('removes an empty nested directory but keeps it out of the skeleton', async () => {
    const paths = await ensureMediaVaultDirectories('europe-2026')
    const nested = join(paths.raw, '2026-07-16-empty')
    await mkdir(nested, { recursive: true })
    const removed = await cleanupEmptyDirectories('europe-2026')
    expect(removed).toContain(nested)
    expect(existsSync(nested)).toBe(false)
  })

  it('never removes the six skeleton directories even when empty', async () => {
    const paths = await ensureMediaVaultDirectories('europe-2026')
    await cleanupEmptyDirectories('europe-2026')
    expect(existsSync(paths.raw)).toBe(true)
    expect(existsSync(paths.crops)).toBe(true)
  })

  it('does not remove a nested directory that still has files', async () => {
    const paths = await ensureMediaVaultDirectories('europe-2026')
    const nested = join(paths.raw, 'has-files')
    await mkdir(nested, { recursive: true })
    await writeFile(join(nested, 'keep.txt'), 'x')
    const removed = await cleanupEmptyDirectories('europe-2026')
    expect(removed).not.toContain(nested)
    expect(existsSync(nested)).toBe(true)
  })
})
