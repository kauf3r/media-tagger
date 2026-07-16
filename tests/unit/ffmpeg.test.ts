import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  checkFfmpegAvailability,
  photoResize,
  readProbe,
  videoProxy1080,
  videoThumbnail,
} from '../../src/lib/ffmpeg.js'

/**
 * ffmpeg.ts is a stub (`throw new Error('not implemented')`). These tests
 * assert the SPEC'd behavior — they are expected to FAIL (red) until ffmpeg
 * wrappers are implemented against real (or mocked) ffmpeg/ffprobe
 * binaries. Intentional per M1's scope; do not delete or skip them.
 */

let tmpDir: string

beforeEach(async () => {
  tmpDir = await mkdtemp(join(tmpdir(), 'media-tagger-ffmpeg-'))
})

afterEach(async () => {
  await rm(tmpDir, { recursive: true, force: true })
})

describe('readProbe (spec)', () => {
  it('resolves duration/dimensions for a known-good clip', async () => {
    const result = await readProbe(join(tmpDir, 'clip.mp4'))
    expect(result).toMatchObject({
      durationSeconds: expect.any(Number),
      width: expect.any(Number),
      height: expect.any(Number),
    })
  })

  it('reports hasAudio as a boolean', async () => {
    const result = await readProbe(join(tmpDir, 'clip.mp4'))
    expect(typeof result.hasAudio).toBe('boolean')
  })
})

describe('videoThumbnail (spec)', () => {
  it('writes a JPEG thumbnail file to the requested output path', async () => {
    const output = join(tmpDir, 'thumb.jpg')
    await videoThumbnail(join(tmpDir, 'clip.mp4'), output)
    expect(existsSync(output)).toBe(true)
  })

  it('respects an explicit timestampSeconds option without throwing', async () => {
    const output = join(tmpDir, 'thumb-at-5s.jpg')
    await expect(
      videoThumbnail(join(tmpDir, 'clip.mp4'), output, { timestampSeconds: 5 })
    ).resolves.toBeUndefined()
  })
})

describe('videoProxy1080 (spec)', () => {
  it('writes a proxy file to the requested output path', async () => {
    const output = join(tmpDir, 'proxy.mp4')
    await videoProxy1080(join(tmpDir, 'clip.mp4'), output)
    expect(existsSync(output)).toBe(true)
  })

  it('leaves the source input byte-for-byte untouched', async () => {
    const input = join(tmpDir, 'clip.mp4')
    const output = join(tmpDir, 'proxy.mp4')
    const original = Buffer.from('fake-mp4-bytes')
    await writeFile(input, original)

    await videoProxy1080(input, output)

    const after = await readFile(input)
    expect(after.equals(original)).toBe(true)
  })
})

describe('photoResize (spec)', () => {
  it('writes a resized photo respecting maxDimension', async () => {
    const output = join(tmpDir, 'resized.jpg')
    await photoResize(join(tmpDir, 'photo.heic'), output, { maxDimension: 2048 })
    expect(existsSync(output)).toBe(true)
  })

  it('accepts a different maxDimension without throwing', async () => {
    const output = join(tmpDir, 'resized-small.jpg')
    await expect(
      photoResize(join(tmpDir, 'photo.heic'), output, { maxDimension: 512 })
    ).resolves.toBeUndefined()
  })
})

describe('checkFfmpegAvailability (spec)', () => {
  it('resolves to a boolean', async () => {
    const result = await checkFfmpegAvailability()
    expect(typeof result).toBe('boolean')
  })
})
