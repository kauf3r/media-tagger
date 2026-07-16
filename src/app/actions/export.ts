'use server'

import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import { asc, desc } from 'drizzle-orm'

import { getDb } from '@/db/client'
import { assets } from '@/db/schema'
import { formatCSVRow, getMediaVaultPath } from '@/lib/export'
import { attachTags, buildAssetWhereClause, type LibraryFilters } from './library'

export interface ExportResult {
  success: boolean
  message: string
  localPath?: string
  recordCount: number
}

// Get filtered assets for export (all matching records, not paginated)
async function getFilteredAssets(filters: LibraryFilters) {
  const db = getDb()
  if (!db) return null

  const where = await buildAssetWhereClause(db, filters)
  const rows = await db.select().from(assets).where(where).orderBy(desc(assets.capturedAt) ?? asc(assets.id))

  return attachTags(db, rows)
}

// Export as JSON
export async function exportAssetsAsJSON(filters: LibraryFilters = {}): Promise<ExportResult> {
  try {
    const assetRows = await getFilteredAssets(filters)

    if (assetRows === null) {
      return {
        success: false,
        message: 'Database not configured (DATABASE_URL unset)',
        recordCount: 0,
      }
    }

    if (assetRows.length === 0) {
      return {
        success: false,
        message: 'No assets found matching the current filters',
        recordCount: 0,
      }
    }

    // Determine project for file path (use filter project or first asset's project)
    const exportProject = filters.project || assetRows[0].project

    // Generate URLs for each asset
    const assetsWithUrls = assetRows.map((asset) => ({
      ...asset,
      original_url: `file:///MediaVault/${asset.project}/raw/${asset.filename}`,
      proxy_url: `file:///MediaVault/${asset.project}/proxies/${asset.filename.replace(/\.[^.]+$/, '_proxy.mp4')}`,
      thumbnail_url: `file:///MediaVault/${asset.project}/thumbnails/${asset.filename.replace(/\.[^.]+$/, '_thumb.jpg')}`,
    }))

    const exportData = {
      exportedAt: new Date().toISOString(),
      filters,
      totalRecords: assetRows.length,
      assets: assetsWithUrls,
    }

    // Write to local MediaVault
    const mediaVaultPath = getMediaVaultPath()
    const projectDir = join(mediaVaultPath, exportProject)
    const jsonPath = join(projectDir, 'index.json')

    await mkdir(projectDir, { recursive: true })
    await writeFile(jsonPath, JSON.stringify(exportData, null, 2), 'utf-8')

    return {
      success: true,
      message: `Exported ${assetRows.length} assets to JSON`,
      localPath: jsonPath,
      recordCount: assetRows.length,
    }
  } catch (error) {
    console.error('Export JSON error:', error)
    return {
      success: false,
      message: 'Failed to export JSON: ' + (error as Error).message,
      recordCount: 0,
    }
  }
}

// Export as CSV
export async function exportAssetsAsCSV(filters: LibraryFilters = {}): Promise<ExportResult> {
  try {
    const assetRows = await getFilteredAssets(filters)

    if (assetRows === null) {
      return {
        success: false,
        message: 'Database not configured (DATABASE_URL unset)',
        recordCount: 0,
      }
    }

    if (assetRows.length === 0) {
      return {
        success: false,
        message: 'No assets found matching the current filters',
        recordCount: 0,
      }
    }

    // Determine project for file path
    const exportProject = filters.project || assetRows[0].project

    // CSV header (exact order as specified)
    const csvHeaders = [
      'id', 'project', 'filename', 'ext', 'capturedAt', 'deviceFamily',
      'deviceModel', 'captureType', 'width', 'height', 'durationS', 'codec',
      'bitrateKbps', 'gpsLat', 'gpsLng', 'hasGps', 'deliverable', 'consent',
      'notes', 'keeper', 'featured', 'payload', 'client', 'locationName', 'sha1',
      'original_url', 'proxy_url', 'thumbnail_url',
    ]

    // Build CSV content
    const csvRows = [csvHeaders.join(',')]

    for (const asset of assetRows) {
      const row = [
        asset.id,
        asset.project,
        asset.filename,
        asset.ext,
        asset.capturedAt ? asset.capturedAt.toISOString() : '',
        asset.deviceFamily,
        asset.deviceModel || '',
        asset.captureType,
        asset.width || '',
        asset.height || '',
        asset.durationS || '',
        asset.codec || '',
        asset.bitrateKbps || '',
        asset.gpsLat || '',
        asset.gpsLng || '',
        asset.hasGps,
        asset.deliverable || '',
        asset.consent || '',
        asset.notes || '',
        asset.keeper,
        asset.featured,
        asset.payload || '',
        asset.client || '',
        asset.locationName || '',
        asset.sha1,
        `file:///MediaVault/${asset.project}/raw/${asset.filename}`,
        `file:///MediaVault/${asset.project}/proxies/${asset.filename.replace(/\.[^.]+$/, '_proxy.mp4')}`,
        `file:///MediaVault/${asset.project}/thumbnails/${asset.filename.replace(/\.[^.]+$/, '_thumb.jpg')}`,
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

    return {
      success: true,
      message: `Exported ${assetRows.length} assets to CSV`,
      localPath: csvPath,
      recordCount: assetRows.length,
    }
  } catch (error) {
    console.error('Export CSV error:', error)
    return {
      success: false,
      message: 'Failed to export CSV: ' + (error as Error).message,
      recordCount: 0,
    }
  }
}
