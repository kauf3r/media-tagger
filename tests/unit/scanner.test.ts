import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { computeStats, pairLivePhotos, scanDirectory, type ScannedFile } from '../../src/lib/scanner.js'

/**
 * scanner.ts is a stub (`throw new Error('not implemented')`). These tests
 * assert the SPEC'd behavior documented in scanner.ts's JSDoc — they are
 * expected to FAIL (red) until the real implementation lands. That is
 * intentional per M1's scope; do not delete or skip them.
 */

let tmpDir: string

beforeEach(async () => {
  tmpDir = await mkdtemp(join(tmpdir(), 'media-tagger-scanner-'))
})

afterEach(async () => {
  await rm(tmpDir, { recursive: true, force: true })
})

describe('scanDirectory (spec)', () => {
  it('returns one ScannedFile per file, including both duplicate-name originals', async () => {
    await writeFile(join(tmpDir, 'IMG_5641.MOV'), Buffer.alloc(10))
    await writeFile(join(tmpDir, 'IMG_5641 (1).mov'), Buffer.alloc(20))

    const files = await scanDirectory(tmpDir)

    expect(files).toHaveLength(2)
    const paths = files.map((f) => f.path).sort()
    expect(paths).toEqual(
      [join(tmpDir, 'IMG_5641 (1).mov'), join(tmpDir, 'IMG_5641.MOV')].sort()
    )
  })

  it('tags an _edited variant with isEditedVariant + its base filename', async () => {
    await writeFile(join(tmpDir, 'IMG_4182.heic'), Buffer.alloc(10))
    await writeFile(join(tmpDir, 'IMG_4182_edited.heic'), Buffer.alloc(15))

    const files = await scanDirectory(tmpDir)
    const edited = files.find((f) => f.filename === 'IMG_4182_edited.heic')

    expect(edited?.isEditedVariant).toBe(true)
    expect(edited?.editedVariantBaseName).toBe('IMG_4182.heic')
  })

  it('never deletes or moves the edited/base pair off disk', async () => {
    await writeFile(join(tmpDir, 'IMG_4182.heic'), Buffer.alloc(10))
    await writeFile(join(tmpDir, 'IMG_4182_edited.heic'), Buffer.alloc(15))

    await scanDirectory(tmpDir)

    const filesAfter = await scanDirectory(tmpDir)
    expect(filesAfter).toHaveLength(2)
  })

  it('recurses into nested subdirectories', async () => {
    const nested = join(tmpDir, 'nested')
    await writeFile(join(tmpDir, 'top.jpg'), Buffer.alloc(1))
    await rm(nested, { recursive: true, force: true })
    const { mkdir } = await import('node:fs/promises')
    await mkdir(nested, { recursive: true })
    await writeFile(join(nested, 'child.jpg'), Buffer.alloc(1))

    const files = await scanDirectory(tmpDir)
    expect(files.map((f) => f.filename).sort()).toEqual(['child.jpg', 'top.jpg'])
  })
})

function fakeFile(filename: string, path: string): ScannedFile {
  return {
    path,
    filename,
    sizeBytes: 1,
    mtime: new Date(),
    isEditedVariant: false,
    editedVariantBaseName: null,
  }
}

describe('pairLivePhotos (spec)', () => {
  it('pairs a HEIC still with its exact-stem MOV companion', () => {
    const files = [
      fakeFile('IMG_1234.HEIC', '/a/IMG_1234.HEIC'),
      fakeFile('IMG_1234.MOV', '/a/IMG_1234.MOV'),
    ]
    const pairs = pairLivePhotos(files)
    expect(pairs).toHaveLength(1)
    expect(pairs[0].still.filename).toBe('IMG_1234.HEIC')
    expect(pairs[0].video.filename).toBe('IMG_1234.MOV')
  })

  it('does NOT pair a still with a duplicate-name-suffixed video (different asset)', () => {
    const files = [
      fakeFile('IMG_1234.HEIC', '/a/IMG_1234.HEIC'),
      fakeFile('IMG_1234 (1).MOV', '/a/IMG_1234 (1).MOV'),
    ]
    const pairs = pairLivePhotos(files)
    expect(pairs).toHaveLength(0)
  })

  it('returns multiple pairs for multiple exact-stem matches', () => {
    const files = [
      fakeFile('IMG_1.HEIC', '/a/IMG_1.HEIC'),
      fakeFile('IMG_1.MOV', '/a/IMG_1.MOV'),
      fakeFile('IMG_2.HEIC', '/a/IMG_2.HEIC'),
      fakeFile('IMG_2.MOV', '/a/IMG_2.MOV'),
    ]
    expect(pairLivePhotos(files)).toHaveLength(2)
  })

  it('leaves an unmatched still out of the pairs list without erroring', () => {
    const files = [fakeFile('IMG_9.HEIC', '/a/IMG_9.HEIC')]
    expect(pairLivePhotos(files)).toEqual([])
  })
})

describe('computeStats (spec)', () => {
  it('counts total files and total bytes', () => {
    const files: ScannedFile[] = [
      { ...fakeFile('a.jpg', '/a.jpg'), sizeBytes: 100 },
      { ...fakeFile('b.jpg', '/b.jpg'), sizeBytes: 200 },
    ]
    const stats = computeStats(files)
    expect(stats.totalFiles).toBe(2)
    expect(stats.totalBytes).toBe(300)
  })

  it('counts edited variants', () => {
    const files: ScannedFile[] = [
      fakeFile('IMG_1.heic', '/IMG_1.heic'),
      { ...fakeFile('IMG_1_edited.heic', '/IMG_1_edited.heic'), isEditedVariant: true, editedVariantBaseName: 'IMG_1.heic' },
    ]
    expect(computeStats(files).editedVariantCount).toBe(1)
  })

  it('flags duplicate original filenames at different paths without deduping them', () => {
    const files: ScannedFile[] = [
      fakeFile('IMG_5641.MOV', '/a/IMG_5641.MOV'),
      fakeFile('IMG_5641.MOV', '/b/IMG_5641.MOV'),
    ]
    const stats = computeStats(files)
    expect(stats.totalFiles).toBe(2)
    expect(stats.duplicateNameCount).toBe(2)
  })

  it('reports zero duplicates when all filenames are unique', () => {
    const files: ScannedFile[] = [
      fakeFile('a.jpg', '/a.jpg'),
      fakeFile('b.jpg', '/b.jpg'),
    ]
    expect(computeStats(files).duplicateNameCount).toBe(0)
  })
})
