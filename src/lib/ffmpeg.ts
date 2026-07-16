/**
 * ffmpeg/ffprobe wrappers (backed by fluent-ffmpeg + ffprobe-static — not
 * wired up yet). All operations here read the source and write only to the
 * given `output` path; they never modify `input` in place.
 */

export interface ProbeResult {
  durationSeconds: number
  width: number
  height: number
  codec: string
  hasAudio: boolean
  /** Degrees of rotation baked into metadata (0/90/180/270), if present. */
  rotation?: number
}

export interface ThumbnailOptions {
  /** Where in the clip to grab the frame. Defaults to a sensible mid-clip point. */
  timestampSeconds?: number
  /** Output width in pixels; height derived to preserve aspect ratio. */
  width?: number
}

export interface ResizeOptions {
  /** Longest edge, in pixels, of the resized output. */
  maxDimension: number
}

/**
 * Probe a media file for duration/dimensions/codec info via ffprobe.
 */
export async function readProbe(_filePath: string): Promise<ProbeResult> {
  throw new Error('not implemented')
}

/**
 * Extract a single JPEG thumbnail frame from a video into `outputPath`.
 */
export async function videoThumbnail(
  _inputPath: string,
  _outputPath: string,
  _options?: ThumbnailOptions
): Promise<void> {
  throw new Error('not implemented')
}

/**
 * Transcode a video into a 1080p H.264 proxy at `outputPath`.
 */
export async function videoProxy1080(_inputPath: string, _outputPath: string): Promise<void> {
  throw new Error('not implemented')
}

/**
 * Resize a still photo to `options.maxDimension` on its longest edge,
 * writing the result to `outputPath`.
 */
export async function photoResize(
  _inputPath: string,
  _outputPath: string,
  _options: ResizeOptions
): Promise<void> {
  throw new Error('not implemented')
}

/**
 * Check whether the ffmpeg/ffprobe binaries this module depends on are
 * available on the current machine. Never throws.
 */
export async function checkFfmpegAvailability(): Promise<boolean> {
  throw new Error('not implemented')
}
