'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

import { getDb } from '@/db/client'
import {
  assets,
  assetTags,
  tags as tagsTable,
  deviceFamilyEnum,
  deliverableEnum,
  consentEnum,
} from '@/db/schema'

// Enum-derived types (no more @prisma/client — these come straight off the
// Drizzle pg-core enum definitions in src/db/schema.ts).
export type DeviceFamily = (typeof deviceFamilyEnum.enumValues)[number]
export type Deliverable = (typeof deliverableEnum.enumValues)[number]
export type Consent = (typeof consentEnum.enumValues)[number]

const DB_UNAVAILABLE_ERROR = 'Database not configured (DATABASE_URL unset)'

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

export interface LibraryAsset {
  id: string
  project: string
  filename: string
  ext: string
  capturedAt: Date | null
  deviceFamily: DeviceFamily
  deviceModel: string | null
  captureType: string
  width: number | null
  height: number | null
  durationS: number | null
  codec: string | null
  bitrateKbps: number | null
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
  sha1: string
  tags: Array<{
    id: string
    name: string
    color?: string
  }>
}

export interface LibraryResult {
  assets: LibraryAsset[]
  totalCount: number
  pageCount: number
  currentPage: number
  error?: string
}

type Db = NonNullable<ReturnType<typeof getDb>>

// Columns eligible for sortBy — whitelisted so an arbitrary client-supplied
// string can never be interpolated into ORDER BY.
const SORTABLE_COLUMNS: Record<string, PgColumn> = {
  capturedAt: assets.capturedAt,
  filename: assets.filename,
  project: assets.project,
  deviceFamily: assets.deviceFamily,
  createdAt: assets.createdAt,
}

function buildAssetConditions(filters: LibraryFilters): SQL[] {
  const conditions: SQL[] = []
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
  } = filters

  if (search) {
    const pattern = `%${search}%`
    const searchCondition = or(
      ilike(assets.filename, pattern),
      ilike(assets.notes, pattern),
      ilike(assets.payload, pattern),
      ilike(assets.client, pattern),
      ilike(assets.locationName, pattern)
    )
    if (searchCondition) conditions.push(searchCondition)
  }

  if (project) conditions.push(eq(assets.project, project))
  if (deviceFamily && deviceFamily.length > 0) {
    conditions.push(inArray(assets.deviceFamily, deviceFamily))
  }
  if (typeof hasGps === 'boolean') conditions.push(eq(assets.hasGps, hasGps))
  if (typeof keeper === 'boolean') conditions.push(eq(assets.keeper, keeper))
  if (typeof featured === 'boolean') conditions.push(eq(assets.featured, featured))
  if (deliverable && deliverable.length > 0) {
    conditions.push(inArray(assets.deliverable, deliverable))
  }
  if (consent && consent.length > 0) {
    conditions.push(inArray(assets.consent, consent))
  }
  if (dateFrom) conditions.push(gte(assets.capturedAt, dateFrom))
  if (dateTo) conditions.push(lte(assets.capturedAt, dateTo))

  return conditions
}

/**
 * Asset IDs that carry at least one of the given tag IDs (mirrors the old
 * Prisma `assetTags: { some: { tagId: { in: tags } } }` semantics).
 */
async function getAssetIdsWithAnyTag(db: Db, tagIds: string[]): Promise<string[]> {
  const rows = await db
    .selectDistinct({ assetId: assetTags.assetId })
    .from(assetTags)
    .where(inArray(assetTags.tagId, tagIds))
  return rows.map((r) => r.assetId)
}

/**
 * Build the full WHERE clause for the asset filters, including the
 * tag-membership subquery. Exported so the export action can reuse the exact
 * same filter semantics instead of re-deriving them.
 */
export async function buildAssetWhereClause(
  db: Db,
  filters: LibraryFilters
): Promise<SQL | undefined> {
  const conditions = buildAssetConditions(filters)

  if (filters.tags && filters.tags.length > 0) {
    const matchingIds = await getAssetIdsWithAnyTag(db, filters.tags)
    conditions.push(matchingIds.length > 0 ? inArray(assets.id, matchingIds) : sql`false`)
  }

  return conditions.length > 0 ? and(...conditions) : undefined
}

/**
 * Attach tags to a set of already-fetched asset rows. Exported so the export
 * action can reuse it instead of re-deriving the join.
 */
export async function attachTags<T extends { id: string }>(
  db: Db,
  rows: T[]
): Promise<(T & { tags: Array<{ id: string; name: string; color?: string }> })[]> {
  if (rows.length === 0) return rows.map((row) => ({ ...row, tags: [] }))

  const assetIds = rows.map((r) => r.id)
  const tagRows = await db
    .select({
      assetId: assetTags.assetId,
      id: tagsTable.id,
      name: tagsTable.name,
      color: tagsTable.color,
    })
    .from(assetTags)
    .innerJoin(tagsTable, eq(assetTags.tagId, tagsTable.id))
    .where(inArray(assetTags.assetId, assetIds))

  const byAsset = new Map<string, Array<{ id: string; name: string; color?: string }>>()
  for (const t of tagRows) {
    const list = byAsset.get(t.assetId) ?? []
    list.push({ id: t.id, name: t.name, color: t.color ?? undefined })
    byAsset.set(t.assetId, list)
  }

  return rows.map((row) => ({ ...row, tags: byAsset.get(row.id) ?? [] }))
}

// Get paginated assets with filters
export async function getAssets(
  filters: LibraryFilters = {},
  pagination: PaginationOptions = {}
): Promise<LibraryResult> {
  const { page = 1, pageSize = 20, sortBy = 'capturedAt', sortOrder = 'desc' } = pagination

  const db = getDb()
  if (!db) {
    return { assets: [], totalCount: 0, pageCount: 0, currentPage: page, error: DB_UNAVAILABLE_ERROR }
  }

  try {
    const where = await buildAssetWhereClause(db, filters)

    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(assets)
      .where(where)
    const totalCount = countRows[0]?.count ?? 0

    const sortColumn = SORTABLE_COLUMNS[sortBy] ?? assets.capturedAt
    const orderExpr = sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn)

    const rows = await db
      .select()
      .from(assets)
      .where(where)
      .orderBy(orderExpr)
      .limit(pageSize)
      .offset((page - 1) * pageSize)

    const withTags = await attachTags(db, rows)

    return {
      assets: withTags,
      totalCount,
      pageCount: Math.ceil(totalCount / pageSize),
      currentPage: page,
    }
  } catch (error) {
    console.error('Error fetching assets:', error)
    return {
      assets: [],
      totalCount: 0,
      pageCount: 0,
      currentPage: page,
      error: 'Failed to fetch assets',
    }
  }
}

// Get unique project names for filter dropdown
export async function getProjects(): Promise<string[]> {
  const db = getDb()
  if (!db) return []

  try {
    const rows = await db.selectDistinct({ project: assets.project }).from(assets).orderBy(asc(assets.project))
    return rows.map((r) => r.project)
  } catch (error) {
    console.error('Error fetching projects:', error)
    return []
  }
}

// Update a single asset
const UpdateAssetDataSchema = z.object({
  project: z.string().optional(),
  deliverable: z.enum(deliverableEnum.enumValues).nullable().optional(),
  consent: z.enum(consentEnum.enumValues).nullable().optional(),
  notes: z.string().nullable().optional(),
  keeper: z.boolean().optional(),
  featured: z.boolean().optional(),
  needsColor: z.boolean().optional(),
  payload: z.string().nullable().optional(),
  client: z.string().nullable().optional(),
  locationName: z.string().nullable().optional(),
})

const UpdateAssetSchema = z.object({
  id: z.string(),
  data: UpdateAssetDataSchema,
})

export async function updateAsset(formData: FormData) {
  const db = getDb()
  if (!db) return { success: false, error: DB_UNAVAILABLE_ERROR }

  try {
    const rawData = {
      id: formData.get('id') as string,
      data: JSON.parse(formData.get('data') as string),
    }

    const { id, data } = UpdateAssetSchema.parse(rawData)

    await db.update(assets).set(data).where(eq(assets.id, id))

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
  data: UpdateAssetDataSchema,
})

export async function updateAssets(formData: FormData) {
  const db = getDb()
  if (!db) return { success: false, error: DB_UNAVAILABLE_ERROR }

  try {
    const rawData = {
      ids: JSON.parse(formData.get('ids') as string),
      data: JSON.parse(formData.get('data') as string),
    }

    const { ids, data } = BatchUpdateSchema.parse(rawData)

    // Filter out undefined values (Drizzle would otherwise write NULL for them)
    const updateData = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined)
    )

    if (Object.keys(updateData).length === 0) {
      return { success: true, updatedCount: 0 }
    }

    await db.update(assets).set(updateData).where(inArray(assets.id, ids))

    revalidatePath('/library')
    return { success: true, updatedCount: ids.length }
  } catch (error) {
    console.error('Error batch updating assets:', error)
    return { success: false, error: 'Failed to update assets' }
  }
}

// Toggle keeper status
export async function toggleKeeper(assetId: string) {
  const db = getDb()
  if (!db) return { success: false, error: DB_UNAVAILABLE_ERROR }

  try {
    const rows = await db
      .select({ keeper: assets.keeper })
      .from(assets)
      .where(eq(assets.id, assetId))
      .limit(1)

    const asset = rows[0]
    if (!asset) {
      return { success: false, error: 'Asset not found' }
    }

    const nextValue = !asset.keeper
    await db.update(assets).set({ keeper: nextValue }).where(eq(assets.id, assetId))

    revalidatePath('/library')
    return { success: true, keeper: nextValue }
  } catch (error) {
    console.error('Error toggling keeper:', error)
    return { success: false, error: 'Failed to toggle keeper status' }
  }
}

// Toggle featured status
export async function toggleFeatured(assetId: string) {
  const db = getDb()
  if (!db) return { success: false, error: DB_UNAVAILABLE_ERROR }

  try {
    const rows = await db
      .select({ featured: assets.featured })
      .from(assets)
      .where(eq(assets.id, assetId))
      .limit(1)

    const asset = rows[0]
    if (!asset) {
      return { success: false, error: 'Asset not found' }
    }

    const nextValue = !asset.featured
    await db.update(assets).set({ featured: nextValue }).where(eq(assets.id, assetId))

    revalidatePath('/library')
    return { success: true, featured: nextValue }
  } catch (error) {
    console.error('Error toggling featured:', error)
    return { success: false, error: 'Failed to toggle featured status' }
  }
}

// Get single asset for detail view
export async function getAssetById(id: string) {
  const db = getDb()
  if (!db) return null

  try {
    const rows = await db.select().from(assets).where(eq(assets.id, id)).limit(1)
    return rows[0] ?? null
  } catch (error) {
    console.error('Error fetching asset:', error)
    return null
  }
}
