/**
 * Filename normalization + device detection.
 *
 * Corpus reality (2026-07-16 export of ~/MediaVault/europe-2026/raw):
 * original device filenames are NOT globally unique. `IMG_5641.MOV` and
 * `IMG_5641 (1).mov` are two DISTINCT assets (the "(1)" suffix is the OS's
 * own duplicate-name disambiguation, not ours) and ~80 `_edited` variants
 * exist (`IMG_4182.heic` + `IMG_4182_edited.heic` — different bytes, the
 * edited one derived from the base). Nothing in this module treats the raw
 * filename as a stable identity — normalize/generateFilename always assigns
 * a fresh project-scoped sequence number, and isEditedVariant/
 * editedVariantBaseName exist so callers (scanner.ts) can *model* the
 * `_edited` relationship without ever collapsing or discarding either file.
 */

export type DeviceFamily = 'mavic' | 'mini3' | 'gopro' | 'iphone' | 'unknown'

export interface ExifDeviceHints {
  make?: string
  model?: string
}

export interface DeviceDetectionResult {
  family: DeviceFamily
  model?: string
  confidence: number
}

export interface GenerateFilenameInput {
  /** Capture timestamp. Only whole-second resolution round-trips through parseFilename. */
  captureDate: Date
  device: string
  project: string
  seq: number
  ext: string
}

export interface ParsedFilename {
  captureDate: Date
  device: string
  project: string
  seq: number
  ext: string
}

export interface SequenceScope {
  captureDate: Date
  device: string
  project: string
}

const EDITED_SUFFIX_RE = /_edited$/i

function basename(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/')
  const parts = normalized.split('/')
  return parts[parts.length - 1] ?? filePath
}

function splitExt(filename: string): { name: string; ext: string } {
  const base = basename(filename)
  const lastDot = base.lastIndexOf('.')
  if (lastDot <= 0) return { name: base, ext: '' }
  return { name: base.slice(0, lastDot), ext: base.slice(lastDot + 1) }
}

function pad(value: number, length: number): string {
  return String(value).padStart(length, '0')
}

function formatUTCDate(date: Date): string {
  return `${pad(date.getUTCFullYear(), 4)}${pad(date.getUTCMonth() + 1, 2)}${pad(date.getUTCDate(), 2)}`
}

function formatUTCTime(date: Date): string {
  return `${pad(date.getUTCHours(), 2)}${pad(date.getUTCMinutes(), 2)}${pad(date.getUTCSeconds(), 2)}`
}

/**
 * Detect the device family for an asset from EXIF Make/Model hints and the
 * original filename, per DEVICE_DETECTION.md. Confidence ranges 0.1
 * (unknown fallback) to 0.95 (EXIF model + filename pattern agree, or a
 * distinctive filename prefix like GoPro's GX/GH/GP). Works unmodified on
 * `_edited` variants — an edited iPhone photo still starts with `IMG_`/`VID_`
 * and detects as 'iphone' the same as its base file.
 */
export function detectDevice(exif: ExifDeviceHints, filename: string): DeviceDetectionResult {
  const make = (exif.make ?? '').toLowerCase()
  const model = (exif.model ?? '').toLowerCase()
  const base = basename(filename).toLowerCase()

  if (make.includes('dji') || base.startsWith('dji_')) {
    if (model.includes('mavic') || base.includes('mavic')) {
      return { family: 'mavic', model: exif.model, confidence: 0.95 }
    }
    if (model.includes('mini') || base.includes('mini')) {
      return { family: 'mini3', model: exif.model, confidence: 0.95 }
    }
    return { family: 'mavic', model: exif.model, confidence: 0.8 }
  }

  if (
    make.includes('gopro') ||
    base.startsWith('gx') ||
    base.startsWith('gh') ||
    base.startsWith('gp')
  ) {
    return { family: 'gopro', model: exif.model, confidence: 0.95 }
  }

  if (
    make.includes('apple') ||
    model.includes('iphone') ||
    base.startsWith('img_') ||
    base.startsWith('vid_')
  ) {
    return { family: 'iphone', model: exif.model, confidence: 0.9 }
  }

  return { family: 'unknown', model: exif.model, confidence: 0.1 }
}

/**
 * True if `filename`'s stem ends in `_edited` (case-insensitive) — Apple
 * Photos' export convention for an edited copy of an original
 * (`IMG_4182.heic` -> `IMG_4182_edited.heic`). These are distinct on-disk
 * assets (different bytes), never duplicates to merge/discard.
 */
export function isEditedVariant(filename: string): boolean {
  const { name } = splitExt(filename)
  return EDITED_SUFFIX_RE.test(name)
}

/**
 * For an `_edited` variant, returns the filename of the base asset it was
 * derived from (same extension, `_edited` suffix stripped). Returns null
 * if `filename` is not an edited variant. This is a naming inference only
 * — it does not verify the base file actually exists on disk.
 */
export function editedVariantBaseName(filename: string): string | null {
  const { name, ext } = splitExt(filename)
  if (!EDITED_SUFFIX_RE.test(name)) return null
  const strippedName = name.replace(EDITED_SUFFIX_RE, '')
  return ext ? `${strippedName}.${ext}` : strippedName
}

/** Lowercase a file extension, stripping any leading dot. */
export function normalizeExtension(ext: string): string {
  return ext.replace(/^\./, '').toLowerCase()
}

/**
 * Build a normalized filename: `{YYYYMMDD}_{HHMMSSZ}_{device}_{project}_{seq}.{ext}`.
 * `captureDate` is interpreted in UTC (the trailing `Z` in the format).
 * `seq` is zero-padded to 4 digits. Extension is normalized (lowercased,
 * dot stripped). `device` and `project` are used verbatim — callers should
 * pass slug-safe (`[a-z0-9-]+`) values, since parseFilename assumes no
 * underscores in either token.
 */
export function generateFilename(input: GenerateFilenameInput): string {
  const { captureDate, device, project, seq, ext } = input
  const datePart = formatUTCDate(captureDate)
  const timePart = formatUTCTime(captureDate)
  const seqPart = pad(seq, 4)
  const extPart = normalizeExtension(ext)
  return `${datePart}_${timePart}Z_${device}_${project}_${seqPart}.${extPart}`
}

const FILENAME_RE = /^(\d{8})_(\d{6})Z_([a-z0-9]+)_([a-z0-9-]+)_(\d+)\.([a-z0-9]+)$/i

/**
 * Parse a filename produced by generateFilename back into its parts.
 * Round-trips generateFilename for whole-second Dates and slug-safe
 * device/project tokens (no underscores). Returns null if `filename`
 * doesn't match the normalized pattern.
 */
export function parseFilename(filename: string): ParsedFilename | null {
  const match = FILENAME_RE.exec(basename(filename))
  if (!match) return null

  const [, datePart, timePart, device, project, seqPart, ext] = match
  const year = Number(datePart.slice(0, 4))
  const month = Number(datePart.slice(4, 6))
  const day = Number(datePart.slice(6, 8))
  const hour = Number(timePart.slice(0, 2))
  const minute = Number(timePart.slice(2, 4))
  const second = Number(timePart.slice(4, 6))

  const captureDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  if (Number.isNaN(captureDate.getTime())) return null

  return {
    captureDate,
    device,
    project,
    seq: Number(seqPart),
    ext: normalizeExtension(ext),
  }
}

/**
 * Given the already-normalized filenames present in a project scope
 * (same capture date + device + project), return the next available
 * sequence number (1 if none match). Non-matching / unparsable filenames
 * are ignored.
 */
export function nextSequenceNumber(existingFilenames: string[], scope: SequenceScope): number {
  const targetDate = formatUTCDate(scope.captureDate)
  let max = 0

  for (const filename of existingFilenames) {
    const parsed = parseFilename(filename)
    if (!parsed) continue
    if (formatUTCDate(parsed.captureDate) !== targetDate) continue
    if (parsed.device !== scope.device) continue
    if (parsed.project !== scope.project) continue
    if (parsed.seq > max) max = parsed.seq
  }

  return max + 1
}
