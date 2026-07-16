import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, posix } from 'node:path'

/**
 * MediaVault project skeleton — every project directory gets exactly these
 * six subdirectories. Order here is the canonical order used anywhere the
 * skeleton is enumerated (ensureMediaVaultDirectories, validateProjectDirectory).
 */
export const PROJECT_SUBDIRS = [
  'raw',
  'proxies',
  'thumbnails',
  'stills_optimized',
  'crops',
  'outputs',
] as const

export type ProjectSubdir = (typeof PROJECT_SUBDIRS)[number]

export interface MediaVaultPaths {
  slug: string
  base: string
  raw: string
  proxies: string
  thumbnails: string
  stillsOptimized: string
  crops: string
  outputs: string
}

export interface DerivativePaths {
  thumbnail: string
  proxy: string
  stillOptimized: string
}

export interface ValidateProjectResult {
  valid: boolean
  missing: ProjectSubdir[]
}

const SUBDIR_TO_KEY: Record<ProjectSubdir, keyof Omit<MediaVaultPaths, 'slug' | 'base'>> = {
  raw: 'raw',
  proxies: 'proxies',
  thumbnails: 'thumbnails',
  stills_optimized: 'stillsOptimized',
  crops: 'crops',
  outputs: 'outputs',
}

/**
 * Resolve the MediaVault base path. Reads `MEDIAVAULT_PATH` (supports a
 * leading `~` for home-directory expansion); defaults to `~/MediaVault`.
 * Pure — does not touch the filesystem.
 */
export function getMediaVaultBasePath(): string {
  const configured = process.env.MEDIAVAULT_PATH
  if (configured && configured.trim().length > 0) {
    if (configured === '~') return homedir()
    if (configured.startsWith('~/')) return join(homedir(), configured.slice(2))
    return configured
  }
  return join(homedir(), 'MediaVault')
}

/**
 * Compute (but do not create) the full path skeleton for a project slug.
 * Pure — does not touch the filesystem. Use ensureMediaVaultDirectories to
 * actually create these on disk.
 */
export function generateMediaVaultPaths(slug: string): MediaVaultPaths {
  const base = join(getMediaVaultBasePath(), slug)
  return {
    slug,
    base,
    raw: join(base, 'raw'),
    proxies: join(base, 'proxies'),
    thumbnails: join(base, 'thumbnails'),
    stillsOptimized: join(base, 'stills_optimized'),
    crops: join(base, 'crops'),
    outputs: join(base, 'outputs'),
  }
}

function stem(filename: string): string {
  const lastDot = filename.lastIndexOf('.')
  return lastDot > 0 ? filename.slice(0, lastDot) : filename
}

/**
 * Compute the expected derivative file paths for an already-normalized
 * filename. Pure — callers decide which of these are actually relevant
 * (e.g. a still photo has no meaningful `proxy` path, a video has no
 * meaningful `stillOptimized` path) based on the asset's media type.
 */
export function generateDerivativePaths(slug: string, filename: string): DerivativePaths {
  const paths = generateMediaVaultPaths(slug)
  const base = stem(filename)
  return {
    thumbnail: join(paths.thumbnails, `${base}_thumb.jpg`),
    proxy: join(paths.proxies, `${base}_proxy.mp4`),
    stillOptimized: join(paths.stillsOptimized, `${base}.jpg`),
  }
}

/**
 * Create the full six-directory skeleton for a project. Idempotent — safe
 * to call on an already-existing project (no error, no data loss).
 */
export async function ensureMediaVaultDirectories(slug: string): Promise<MediaVaultPaths> {
  const paths = generateMediaVaultPaths(slug)
  await mkdir(paths.base, { recursive: true })
  for (const subdir of PROJECT_SUBDIRS) {
    await mkdir(join(paths.base, subdir), { recursive: true })
  }
  return paths
}

/**
 * Relative (forward-slash, OS-independent) export path for a file within a
 * project — the form written into exports/CSVs, never an absolute path.
 */
export function getRelativeExportPaths(
  slug: string,
  filename: string,
  type: ProjectSubdir
): string {
  return posix.join(slug, type, filename)
}

/**
 * Check that a project directory has the full six-directory skeleton.
 * Does not create anything.
 */
export async function validateProjectDirectory(slug: string): Promise<ValidateProjectResult> {
  const paths = generateMediaVaultPaths(slug)
  const missing: ProjectSubdir[] = []

  if (!existsSync(paths.base)) {
    return { valid: false, missing: [...PROJECT_SUBDIRS] }
  }

  for (const subdir of PROJECT_SUBDIRS) {
    const key = SUBDIR_TO_KEY[subdir]
    if (!existsSync(paths[key])) {
      missing.push(subdir)
    }
  }

  return { valid: missing.length === 0, missing }
}

async function dirSizeBytes(dirPath: string): Promise<number> {
  if (!existsSync(dirPath)) return 0
  let total = 0
  const entries = await readdir(dirPath, { withFileTypes: true })
  for (const entry of entries) {
    const full = join(dirPath, entry.name)
    if (entry.isDirectory()) {
      total += await dirSizeBytes(full)
    } else if (entry.isFile()) {
      const info = await stat(full)
      total += info.size
    }
  }
  return total
}

/**
 * Total size in bytes of everything under a project's directory (recursive).
 * Returns 0 if the project doesn't exist.
 */
export async function getProjectSize(slug: string): Promise<number> {
  const paths = generateMediaVaultPaths(slug)
  return dirSizeBytes(paths.base)
}

async function isDirEmpty(dirPath: string): Promise<boolean> {
  const entries = await readdir(dirPath)
  return entries.length === 0
}

async function removeEmptyDirsRecursive(
  dirPath: string,
  protectedPaths: Set<string>,
  removed: string[]
): Promise<void> {
  if (!existsSync(dirPath)) return
  const entries = await readdir(dirPath, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const full = join(dirPath, entry.name)
      await removeEmptyDirsRecursive(full, protectedPaths, removed)
    }
  }

  if (protectedPaths.has(dirPath)) return

  if (await isDirEmpty(dirPath)) {
    await rm(dirPath, { recursive: true })
    removed.push(dirPath)
  }
}

/**
 * Remove empty directories nested under a project's skeleton (e.g. stray
 * empty date-bucket subfolders left behind by a partial ingest). Never
 * removes the project base directory or any of the six skeleton subdirs,
 * even if they are empty — the skeleton contract must always hold.
 * Returns the absolute paths that were removed.
 */
export async function cleanupEmptyDirectories(slug: string): Promise<string[]> {
  const paths = generateMediaVaultPaths(slug)
  const protectedPaths = new Set<string>([
    paths.base,
    paths.raw,
    paths.proxies,
    paths.thumbnails,
    paths.stillsOptimized,
    paths.crops,
    paths.outputs,
  ])
  const removed: string[] = []
  await removeEmptyDirsRecursive(paths.base, protectedPaths, removed)
  return removed
}
