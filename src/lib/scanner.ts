import type { DeviceFamily } from './normalize.js'

/**
 * Directory scanning + Live Photo pairing + stats.
 *
 * Contract note (corpus reality, see normalize.ts header): the original
 * filename is NOT a unique key. `IMG_5641.MOV` and `IMG_5641 (1).mov` are
 * two distinct source files that must both survive scanning as separate
 * ScannedFile entries (distinguished by full path + sha1, never collapsed
 * on filename). `_edited` variants (`IMG_4182_edited.heic`) are likewise
 * kept as their own ScannedFile — scanDirectory tags them via
 * normalize.isEditedVariant/editedVariantBaseName so downstream stages know
 * they're a derivative of a sibling file, but they are never merged,
 * skipped, or deduped away.
 */

export interface ScannedFile {
  /** Absolute path on disk. */
  path: string
  /** Original filename as found on disk (not yet normalized). */
  filename: string
  sizeBytes: number
  mtime: Date
  isEditedVariant: boolean
  /** Filename of the base asset this is an edited derivative of, if any. */
  editedVariantBaseName: string | null
}

export interface LivePhotoPair {
  still: ScannedFile
  video: ScannedFile
}

export interface ScanStats {
  totalFiles: number
  totalBytes: number
  byDeviceFamily: Record<DeviceFamily, number>
  editedVariantCount: number
  livePhotoPairCount: number
  /** Original filenames that appear more than once at different paths (e.g. "IMG_5641.MOV" x2). */
  duplicateNameCount: number
}

/**
 * Recursively walk `dirPath` and return one ScannedFile per file found.
 * Read-only — never moves, renames, or deletes anything under `dirPath`.
 * Every file on disk gets an entry, including duplicate-original-name and
 * `_edited` files (see module contract above).
 */
export async function scanDirectory(_dirPath: string): Promise<ScannedFile[]> {
  throw new Error('not implemented')
}

/**
 * Pair iPhone Live Photo stills (HEIC/JPG) with their companion video
 * (MOV) by exact filename stem match — `IMG_1234.HEIC` pairs only with
 * `IMG_1234.MOV`, NOT with `IMG_1234 (1).MOV` (a distinct asset per the
 * duplicate-original-name reality). Files with no matching companion are
 * simply absent from the returned pairs, not errored.
 */
export function pairLivePhotos(_files: ScannedFile[]): LivePhotoPair[] {
  throw new Error('not implemented')
}

/**
 * Aggregate scan-level statistics from a list of ScannedFile. Pure —
 * takes the already-scanned list, does not touch the filesystem.
 */
export function computeStats(_files: ScannedFile[]): ScanStats {
  throw new Error('not implemented')
}
