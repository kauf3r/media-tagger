'use server'

import { prisma } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { DeviceFamily, Deliverable, Consent } from '@prisma/client'

// Types for filters and pagination
export interface LibraryFilters {
  search?: string
  project?: string
  deviceFamily?: DeviceFamily[]
  hasGps?: boolean
  keeper?: boolean
  featured?: boolean
  deliverable?: Deliverable[]
  consent?: Consent[]
  dateFrom?: Date
  dateTo?: Date
  tags?: string[]
}

export interface PaginationOptions {
  page?: number
  pageSize?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface LibraryResult {
  assets: Array<{
    id: string
    project: string
    filename: string
    ext: string
    capturedAtUtc: Date
    deviceFamily: DeviceFamily
    deviceModel: string | null
    captureType: string
    width: number | null
    height: number | null
    durationSec: number | null
    hasGps: boolean
    gpsLat: number | null
    gpsLng: number | null
    deliverable: Deliverable | null
    consent: Consent | null
    notes: string | null
    keeper: boolean
    featured: boolean
    needsColor: boolean
    payload: string | null
    client: string | null
    locationName: string | null
    normalizedPath: string
    tags: Array<{
      id: string
      name: string
      color?: string
    }>
  }>
  totalCount: number
  pageCount: number
  currentPage: number
}

// Get paginated assets with filters
export async function getAssets(
  filters: LibraryFilters = {},
  pagination: PaginationOptions = {}
): Promise<LibraryResult> {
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

  const {
    page = 1,
    pageSize = 20,
    sortBy = 'capturedAtUtc',
    sortOrder = 'desc'
  } = pagination

  // Build where clause
  const where: any = {}

  if (search) {
    // SQLite doesn't support case-insensitive mode, so we use lowercase comparison
    const searchLower = search.toLowerCase()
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

  // Get total count
  const totalCount = await prisma.asset.count({ where })

  // Get paginated results
  const assets = await prisma.asset.findMany({
    where,
    orderBy: { [sortBy]: sortOrder },
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      project: true,
      filename: true,
      ext: true,
      capturedAtUtc: true,
      deviceFamily: true,
      deviceModel: true,
      captureType: true,
      width: true,
      height: true,
      durationSec: true,
      hasGps: true,
      gpsLat: true,
      gpsLng: true,
      deliverable: true,
      consent: true,
      notes: true,
      keeper: true,
      featured: true,
      needsColor: true,
      payload: true,
      client: true,
      locationName: true,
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

  const pageCount = Math.ceil(totalCount / pageSize)

  // Transform assets to flatten tags
  const transformedAssets = assets.map(asset => {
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

  return {
    assets: transformedAssets,
    totalCount,
    pageCount,
    currentPage: page
  }
}

// Get unique project names for filter dropdown
export async function getProjects(): Promise<string[]> {
  const projects = await prisma.asset.findMany({
    select: { project: true },
    distinct: ['project'],
    orderBy: { project: 'asc' }
  })
  
  return projects.map((p: { project: string }) => p.project)
}

// Update a single asset
const UpdateAssetSchema = z.object({
  id: z.string(),
  data: z.object({
    project: z.string().optional(),
    deliverable: z.enum(['b_roll', 'hero', 'mapping', 'social', 'other']).nullable().optional(),
    consent: z.enum(['ok', 'restricted', 'unknown']).nullable().optional(),
    notes: z.string().nullable().optional(),
    keeper: z.boolean().optional(),
    featured: z.boolean().optional(),
    needsColor: z.boolean().optional(),
    payload: z.string().nullable().optional(),
    client: z.string().nullable().optional(),
    locationName: z.string().nullable().optional(),
  })
})

export async function updateAsset(formData: FormData) {
  try {
    const rawData = {
      id: formData.get('id') as string,
      data: JSON.parse(formData.get('data') as string)
    }
    
    const { id, data } = UpdateAssetSchema.parse(rawData)
    
    await prisma.asset.update({
      where: { id },
      data
    })
    
    revalidatePath('/library')
    return { success: true }
  } catch (error) {
    console.error('Error updating asset:', error)
    return { success: false, error: 'Failed to update asset' }
  }
}

// Batch update multiple assets
const BatchUpdateSchema = z.object({
  ids: z.array(z.string()),
  data: z.object({
    project: z.string().optional(),
    deliverable: z.enum(['b_roll', 'hero', 'mapping', 'social', 'other']).nullable().optional(),
    consent: z.enum(['ok', 'restricted', 'unknown']).nullable().optional(),
    keeper: z.boolean().optional(),
    featured: z.boolean().optional(),
    needsColor: z.boolean().optional(),
    payload: z.string().nullable().optional(),
    client: z.string().nullable().optional(),
    locationName: z.string().nullable().optional(),
  })
})

export async function updateAssets(formData: FormData) {
  try {
    const rawData = {
      ids: JSON.parse(formData.get('ids') as string),
      data: JSON.parse(formData.get('data') as string)
    }
    
    const { ids, data } = BatchUpdateSchema.parse(rawData)
    
    // Filter out undefined values
    const updateData = Object.fromEntries(
      Object.entries(data).filter(([_, value]) => value !== undefined)
    )
    
    await prisma.asset.updateMany({
      where: { id: { in: ids } },
      data: updateData
    })
    
    revalidatePath('/library')
    return { success: true, updatedCount: ids.length }
  } catch (error) {
    console.error('Error batch updating assets:', error)
    return { success: false, error: 'Failed to update assets' }
  }
}

// Toggle keeper status
export async function toggleKeeper(assetId: string) {
  try {
    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      select: { keeper: true }
    })
    
    if (!asset) {
      return { success: false, error: 'Asset not found' }
    }
    
    await prisma.asset.update({
      where: { id: assetId },
      data: { keeper: !asset.keeper }
    })
    
    revalidatePath('/library')
    return { success: true, keeper: !asset.keeper }
  } catch (error) {
    console.error('Error toggling keeper:', error)
    return { success: false, error: 'Failed to toggle keeper status' }
  }
}

// Toggle featured status
export async function toggleFeatured(assetId: string) {
  try {
    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      select: { featured: true }
    })
    
    if (!asset) {
      return { success: false, error: 'Asset not found' }
    }
    
    await prisma.asset.update({
      where: { id: assetId },
      data: { featured: !asset.featured }
    })
    
    revalidatePath('/library')
    return { success: true, featured: !asset.featured }
  } catch (error) {
    console.error('Error toggling featured:', error)
    return { success: false, error: 'Failed to toggle featured status' }
  }
}

// Get single asset for detail view
export async function getAssetById(id: string) {
  try {
    const asset = await prisma.asset.findUnique({
      where: { id }
    })
    
    return asset
  } catch (error) {
    console.error('Error fetching asset:', error)
    return null
  }
}