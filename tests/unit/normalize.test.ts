import { describe, expect, it } from 'vitest'
import {
  detectDevice,
  editedVariantBaseName,
  generateFilename,
  isEditedVariant,
  nextSequenceNumber,
  normalizeExtension,
  parseFilename,
} from '../../src/lib/normalize.js'

describe('detectDevice', () => {
  it('detects Mavic via EXIF model', () => {
    const result = detectDevice({ make: 'DJI', model: 'Mavic 4 Pro' }, 'DJI_0001.MP4')
    expect(result).toEqual({ family: 'mavic', model: 'Mavic 4 Pro', confidence: 0.95 })
  })

  it('detects Mavic via filename when EXIF model is missing', () => {
    const result = detectDevice({ make: 'DJI' }, 'DJI_mavic_0001.DNG')
    expect(result.family).toBe('mavic')
    expect(result.confidence).toBe(0.95)
  })

  it('detects Mini 3 Pro via EXIF model', () => {
    const result = detectDevice({ make: 'DJI', model: 'Mini 3 Pro' }, 'DJI_0002.MP4')
    expect(result).toEqual({ family: 'mini3', model: 'Mini 3 Pro', confidence: 0.95 })
  })

  it('detects Mini 3 Pro via filename', () => {
    const result = detectDevice({ make: 'DJI' }, 'DJI_mini_0002.MP4')
    expect(result.family).toBe('mini3')
  })

  it('falls back to generic mavic (0.8) for an unrecognized DJI model', () => {
    const result = detectDevice({ make: 'DJI', model: 'Air 3' }, 'DJI_0003.MP4')
    expect(result).toEqual({ family: 'mavic', model: 'Air 3', confidence: 0.8 })
  })

  it('detects GoPro via EXIF make', () => {
    const result = detectDevice({ make: 'GoPro', model: 'HERO 12' }, 'random.mp4')
    expect(result.family).toBe('gopro')
    expect(result.confidence).toBe(0.95)
  })

  it('detects GoPro via GX filename prefix', () => {
    const result = detectDevice({}, 'GX010045.MP4')
    expect(result.family).toBe('gopro')
  })

  it('detects GoPro via GH filename prefix', () => {
    const result = detectDevice({}, 'GH010045.MP4')
    expect(result.family).toBe('gopro')
  })

  it('detects iPhone via EXIF make Apple', () => {
    const result = detectDevice({ make: 'Apple', model: 'iPhone 15 Pro' }, 'random.heic')
    expect(result.family).toBe('iphone')
    expect(result.confidence).toBe(0.9)
  })

  it('detects iPhone via IMG_ filename prefix with no EXIF', () => {
    const result = detectDevice({}, 'IMG_5641.MOV')
    expect(result.family).toBe('iphone')
  })

  it('detects iPhone via VID_ filename prefix', () => {
    const result = detectDevice({}, 'VID_1234.MOV')
    expect(result.family).toBe('iphone')
  })

  it('still detects iPhone on an _edited variant filename', () => {
    const result = detectDevice({ make: 'Apple' }, 'IMG_4182_edited.heic')
    expect(result.family).toBe('iphone')
  })

  it('falls back to unknown with low confidence when nothing matches', () => {
    const result = detectDevice({}, 'DSC00123.ARW')
    expect(result).toEqual({ family: 'unknown', model: undefined, confidence: 0.1 })
  })
})

describe('isEditedVariant / editedVariantBaseName', () => {
  it('flags a standard _edited suffix', () => {
    expect(isEditedVariant('IMG_4182_edited.heic')).toBe(true)
  })

  it('is case-insensitive', () => {
    expect(isEditedVariant('IMG_4182_EDITED.HEIC')).toBe(true)
  })

  it('does not flag a base file', () => {
    expect(isEditedVariant('IMG_4182.heic')).toBe(false)
  })

  it('does not flag a filename that merely contains "edited" mid-word', () => {
    expect(isEditedVariant('editedphoto.jpg')).toBe(false)
  })

  it('computes the base filename for an edited variant', () => {
    expect(editedVariantBaseName('IMG_4182_edited.heic')).toBe('IMG_4182.heic')
  })

  it('returns null for a non-edited filename', () => {
    expect(editedVariantBaseName('IMG_4182.heic')).toBeNull()
  })

  it('preserves extension case-insensitively on the base name', () => {
    expect(editedVariantBaseName('IMG_9999_EDITED.HEIC')).toBe('IMG_9999.HEIC')
  })
})

describe('normalizeExtension', () => {
  it('lowercases and strips a leading dot', () => {
    expect(normalizeExtension('.HEIC')).toBe('heic')
  })

  it('lowercases without a leading dot', () => {
    expect(normalizeExtension('MOV')).toBe('mov')
  })

  it('is a no-op on an already-normalized extension', () => {
    expect(normalizeExtension('jpg')).toBe('jpg')
  })
})

describe('generateFilename', () => {
  const captureDate = new Date(Date.UTC(2026, 6, 16, 14, 32, 0))

  it('produces the documented format', () => {
    const name = generateFilename({
      captureDate,
      device: 'iphone',
      project: 'europe-2026',
      seq: 1,
      ext: 'HEIC',
    })
    expect(name).toBe('20260716_143200Z_iphone_europe-2026_0001.heic')
  })

  it('zero-pads the sequence number to 4 digits', () => {
    const name = generateFilename({
      captureDate,
      device: 'mavic',
      project: 'europe-2026',
      seq: 42,
      ext: 'dng',
    })
    expect(name).toContain('_0042.dng')
  })

  it('normalizes an uppercase extension', () => {
    const name = generateFilename({
      captureDate,
      device: 'mini3',
      project: 'europe-2026',
      seq: 3,
      ext: '.MP4',
    })
    expect(name.endsWith('.mp4')).toBe(true)
  })
})

describe('parseFilename', () => {
  it('round-trips generateFilename output', () => {
    const captureDate = new Date(Date.UTC(2026, 6, 16, 9, 5, 30))
    const input = { captureDate, device: 'iphone', project: 'europe-2026', seq: 7, ext: 'heic' }
    const name = generateFilename(input)
    const parsed = parseFilename(name)
    expect(parsed).toEqual({
      captureDate,
      device: 'iphone',
      project: 'europe-2026',
      seq: 7,
      ext: 'heic',
    })
  })

  it('round-trips with a hyphenated project slug', () => {
    const captureDate = new Date(Date.UTC(2026, 0, 1, 0, 0, 0))
    const name = generateFilename({
      captureDate,
      device: 'gopro',
      project: 'asi-behind-the-range',
      seq: 100,
      ext: 'mp4',
    })
    expect(parseFilename(name)?.project).toBe('asi-behind-the-range')
  })

  it('returns null for an unrelated filename', () => {
    expect(parseFilename('IMG_5641.MOV')).toBeNull()
  })

  it('returns null for a malformed normalized-looking filename', () => {
    expect(parseFilename('2026071_143200Z_iphone_europe-2026_0001.heic')).toBeNull()
  })
})

describe('nextSequenceNumber', () => {
  const captureDate = new Date(Date.UTC(2026, 6, 16, 0, 0, 0))
  const scope = { captureDate, device: 'iphone', project: 'europe-2026' }

  it('returns 1 when no existing filenames match', () => {
    expect(nextSequenceNumber([], scope)).toBe(1)
  })

  it('returns max+1 among matching filenames', () => {
    const existing = [
      generateFilename({ ...scope, seq: 1, ext: 'heic' }),
      generateFilename({ ...scope, seq: 5, ext: 'heic' }),
      generateFilename({ ...scope, seq: 3, ext: 'heic' }),
    ]
    expect(nextSequenceNumber(existing, scope)).toBe(6)
  })

  it('ignores filenames from a different device/project/date scope', () => {
    const otherDevice = generateFilename({ ...scope, device: 'mavic', seq: 99, ext: 'dng' })
    const otherDate = generateFilename({
      ...scope,
      captureDate: new Date(Date.UTC(2026, 6, 17, 0, 0, 0)),
      seq: 50,
      ext: 'heic',
    })
    const matching = generateFilename({ ...scope, seq: 2, ext: 'heic' })
    expect(nextSequenceNumber([otherDevice, otherDate, matching], scope)).toBe(3)
  })
})
