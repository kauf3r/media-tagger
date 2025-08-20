'use server'

import { prisma } from '@/lib/db'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import { formatCSVRow, getMediaVaultPath } from '@/lib/export'
import type { LibraryFilters } from './library'

export interface ExportResult {
  success: boolean
  message: string
  localPath?: string
  supabasePath?: string
  recordCount: number
}

// Get filtered assets for export (all matching records, not paginated)
async function getFilteredAssets(filters: LibraryFilters) {
  const {
    search,
    project,
    deviceFamily,
    hasGps,
    keeper,
    featured,
    deliverable,
    consent,
    dateFrom,
    dateTo,
    tags
  } = filters

  // Build where clause (same logic as library.ts)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {}

  if (search) {
    where.OR = [
      { filename: { contains: search } },
      { notes: { contains: search } },
      { payload: { contains: search } },
      { client: { contains: search } },
      { locationName: { contains: search } }
    ]
  }

  if (project) {
    where.project = project
  }

  if (deviceFamily && deviceFamily.length > 0) {
    where.deviceFamily = { in: deviceFamily }
  }

  if (typeof hasGps === 'boolean') {
    where.hasGps = hasGps
  }

  if (typeof keeper === 'boolean') {
    where.keeper = keeper
  }

  if (typeof featured === 'boolean') {
    where.featured = featured
  }

  if (deliverable && deliverable.length > 0) {
    where.deliverable = { in: deliverable }
  }

  if (consent && consent.length > 0) {
    where.consent = { in: consent }
  }

  if (dateFrom || dateTo) {
    where.capturedAtUtc = {}
    if (dateFrom) where.capturedAtUtc.gte = dateFrom
    if (dateTo) where.capturedAtUtc.lte = dateTo
  }

  if (tags && tags.length > 0) {
    where.assetTags = {
      some: {
        tagId: { in: tags }
      }
    }
  }

  // Get all matching assets (no pagination for export)
  const assets = await prisma.asset.findMany({
    where,
    orderBy: { capturedAtUtc: 'desc' },
    select: {
      id: true,
      project: true,
      filename: true,
      ext: true,
      capturedAtUtc: true,
      tzOffset: true,
      deviceFamily: true,
      deviceModel: true,
      captureType: true,
      width: true,
      height: true,
      durationSec: true,
      codec: true,
      bitrateKbps: true,
      gpsLat: true,
      gpsLng: true,
      gpsAlt: true,
      hasGps: true,
      deliverable: true,
      consent: true,
      notes: true,
      keeper: true,
      featured: true,
      payload: true,
      client: true,
      locationName: true,
      hashSha1: true,
      normalizedPath: true,
      assetTags: {
        select: {
          tag: {
            select: {
              id: true,
              name: true,
              color: true
            }
          }
        }
      }
    }
  })

  // Transform assets to flatten tags
  return assets.map(asset => {
    const { assetTags, ...assetData } = asset
    return {
      ...assetData,
      tags: assetTags.map(at => ({
        id: at.tag.id,
        name: at.tag.name,
        color: at.tag.color || undefined
      }))
    }
  })
}

// Export as JSON
export async function exportAssetsAsJSON(filters: LibraryFilters = {}): Promise<ExportResult> {
  try {
    const assets = await getFilteredAssets(filters)
    
    if (assets.length === 0) {
      return {
        success: false,
        message: 'No assets found matching the current filters',
        recordCount: 0
      }
    }

    // Determine project for file path (use filter project or first asset's project)
    const exportProject = filters.project || assets[0].project
    
    // Generate URLs for each asset
    const assetsWithUrls = await Promise.all(
      assets.map(async (asset) => ({
        ...asset,
        original_url: `file:///MediaVault/${asset.project}/raw/${asset.filename}`,
        proxy_url: `file:///MediaVault/${asset.project}/proxies/${asset.filename.replace(/\.[^.]+$/, '_proxy.mp4')}`,
        thumbnail_url: `file:///MediaVault/${asset.project}/thumbnails/${asset.filename.replace(/\.[^.]+$/, '_thumb.jpg')}`
      }))
    )

    const exportData = {
      exportedAt: new Date().toISOString(),
      filters: filters,
      totalRecords: assets.length,
      assets: assetsWithUrls
    }

    // Write to local MediaVault
    const mediaVaultPath = getMediaVaultPath()
    const projectDir = join(mediaVaultPath, exportProject)
    const jsonPath = join(projectDir, 'index.json')
    
    await mkdir(projectDir, { recursive: true })
    await writeFile(jsonPath, JSON.stringify(exportData, null, 2), 'utf-8')

    // TODO: In team mode, also upload to Supabase Storage
    // For now, just local file output

    return {
      success: true,
      message: `Exported ${assets.length} assets to JSON`,
      localPath: jsonPath,
      recordCount: assets.length
    }

  } catch (error) {
    console.error('Export JSON error:', error)
    return {
      success: false,
      message: 'Failed to export JSON: ' + (error as Error).message,
      recordCount: 0
    }
  }
}

// Export as CSV
export async function exportAssetsAsCSV(filters: LibraryFilters = {}): Promise<ExportResult> {
  try {
    const assets = await getFilteredAssets(filters)
    
    if (assets.length === 0) {
      return {
        success: false,
        message: 'No assets found matching the current filters',
        recordCount: 0
      }
    }

    // Determine project for file path
    const exportProject = filters.project || assets[0].project

    // CSV header (exact order as specified)
    const csvHeaders = [
      'id', 'project', 'filename', 'ext', 'capturedAtUtc', 'tzOffset', 'deviceFamily',
      'deviceModel', 'captureType', 'width', 'height', 'durationSec', 'codec',
      'bitrateKbps', 'gpsLat', 'gpsLng', 'gpsAlt', 'hasGps', 'deliverable', 'consent',
      'notes', 'keeper', 'featured', 'payload', 'client', 'locationName', 'hashSha1',
      'original_url', 'proxy_url', 'thumbnail_url'
    ]

    // Build CSV content
    const csvRows = [csvHeaders.join(',')]
    
    for (const asset of assets) {
      const row = [
        asset.id,
        asset.project,
        asset.filename,
        asset.ext,
        asset.capturedAtUtc.toISOString(),
        asset.tzOffset || '',
        asset.deviceFamily,
        asset.deviceModel || '',
        asset.captureType,
        asset.width || '',
        asset.height || '',
        asset.durationSec || '',
        asset.codec || '',
        asset.bitrateKbps || '',
        asset.gpsLat || '',
        asset.gpsLng || '',
        asset.gpsAlt || '',
        asset.hasGps,
        asset.deliverable || '',
        asset.consent || '',
        asset.notes || '',
        asset.keeper,
        asset.featured,
        asset.payload || '',
        asset.client || '',
        asset.locationName || '',
        asset.hashSha1,
        `file:///MediaVault/${asset.project}/raw/${asset.filename}`,
        `file:///MediaVault/${asset.project}/proxies/${asset.filename.replace(/\.[^.]+$/, '_proxy.mp4')}`,
        `file:///MediaVault/${asset.project}/thumbnails/${asset.filename.replace(/\.[^.]+$/, '_thumb.jpg')}`
      ]
      
      csvRows.push(formatCSVRow(row))
    }

    const csvContent = csvRows.join('\n')

    // Write to local MediaVault
    const mediaVaultPath = getMediaVaultPath()
    const projectDir = join(mediaVaultPath, exportProject)
    const csvPath = join(projectDir, 'index.csv')
    
    await mkdir(projectDir, { recursive: true })
    await writeFile(csvPath, csvContent, 'utf-8')

    // TODO: In team mode, also upload to Supabase Storage

    return {
      success: true,
      message: `Exported ${assets.length} assets to CSV`,
      localPath: csvPath,
      recordCount: assets.length
    }

  } catch (error) {
    console.error('Export CSV error:', error)
    return {
      success: false,
      message: 'Failed to export CSV: ' + (error as Error).message,
      recordCount: 0
    }
  }
}