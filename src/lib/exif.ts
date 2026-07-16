/**
 * EXIF metadata reading (backed by exiftool-vendored — not wired up yet).
 */

export interface ExifData {
  make?: string
  model?: string
  dateTimeOriginal?: Date
  gps?: { lat: number; lon: number }
  /** Raw tag bag as returned by the underlying exiftool process. */
  raw: Record<string, unknown>
}

/**
 * Read EXIF metadata for a single file. Never mutates the source file.
 */
export async function readExif(_filePath: string): Promise<ExifData> {
  throw new Error('not implemented')
}
