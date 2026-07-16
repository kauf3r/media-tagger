'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { and, count, eq, ilike, inArray, ne } from 'drizzle-orm'

import { getDb } from '@/db/client'
import { assetTags, tags as tagsTable } from '@/db/schema'

const DB_UNAVAILABLE_ERROR = 'Database not configured (DATABASE_URL unset)'

export interface TagResult {
  success: boolean
  message: string
  error?: string
  tag?: {
    id: string
    name: string
    color?: string
  }
}

export interface TagsResult {
  success: boolean
  tags: Array<{
    id: string
    name: string
    color?: string
    assetCount: number
  }>
  error?: string
}

const CreateTagSchema = z.object({
  name: z.string().min(1).max(50).trim(),
  color: z.string().optional(),
})

const UpdateTagSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(50).trim(),
  color: z.string().optional(),
})

/**
 * Get all tags with asset counts
 */
export async function getTags(): Promise<TagsResult> {
  const db = getDb()
  if (!db) return { success: false, tags: [], error: DB_UNAVAILABLE_ERROR }

  try {
    const rows = await db
      .select({
        id: tagsTable.id,
        name: tagsTable.name,
        color: tagsTable.color,
        assetCount: count(assetTags.assetId),
      })
      .from(tagsTable)
      .leftJoin(assetTags, eq(assetTags.tagId, tagsTable.id))
      .groupBy(tagsTable.id, tagsTable.name, tagsTable.color)
      .orderBy(tagsTable.name)

    return {
      success: true,
      tags: rows.map((tag) => ({
        id: tag.id,
        name: tag.name,
        color: tag.color || undefined,
        assetCount: Number(tag.assetCount),
      })),
    }
  } catch (error) {
    console.error('Failed to get tags:', error)
    return {
      success: false,
      tags: [],
      error: 'Failed to fetch tags',
    }
  }
}

/**
 * Create a new tag
 */
export async function createTag(formData: FormData): Promise<TagResult> {
  const db = getDb()
  if (!db) return { success: false, message: 'Failed to create tag', error: DB_UNAVAILABLE_ERROR }

  try {
    const data = CreateTagSchema.parse({
      name: formData.get('name'),
      color: formData.get('color') || undefined,
    })

    // Check if tag already exists (case-insensitive)
    const existingRows = await db
      .select({ id: tagsTable.id })
      .from(tagsTable)
      .where(ilike(tagsTable.name, data.name))
      .limit(1)

    if (existingRows.length > 0) {
      return {
        success: false,
        message: 'Tag already exists',
        error: 'A tag with this name already exists',
      }
    }

    const inserted = await db
      .insert(tagsTable)
      .values({ name: data.name, color: data.color })
      .returning()

    const tag = inserted[0]

    revalidatePath('/settings')
    revalidatePath('/library')

    return {
      success: true,
      message: 'Tag created successfully',
      tag: {
        id: tag.id,
        name: tag.name,
        color: tag.color || undefined,
      },
    }
  } catch (error) {
    console.error('Failed to create tag:', error)
    return {
      success: false,
      message: 'Failed to create tag',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update an existing tag
 */
export async function updateTag(formData: FormData): Promise<TagResult> {
  const db = getDb()
  if (!db) return { success: false, message: 'Failed to update tag', error: DB_UNAVAILABLE_ERROR }

  try {
    const data = UpdateTagSchema.parse({
      id: formData.get('id'),
      name: formData.get('name'),
      color: formData.get('color') || undefined,
    })

    // Check if another tag has this name
    const existingRows = await db
      .select({ id: tagsTable.id })
      .from(tagsTable)
      .where(and(ilike(tagsTable.name, data.name), ne(tagsTable.id, data.id)))
      .limit(1)

    if (existingRows.length > 0) {
      return {
        success: false,
        message: 'Tag name already exists',
        error: 'Another tag with this name already exists',
      }
    }

    const updated = await db
      .update(tagsTable)
      .set({ name: data.name, color: data.color })
      .where(eq(tagsTable.id, data.id))
      .returning()

    const tag = updated[0]
    if (!tag) {
      return { success: false, message: 'Tag not found', error: 'Tag not found' }
    }

    revalidatePath('/settings')
    revalidatePath('/library')

    return {
      success: true,
      message: 'Tag updated successfully',
      tag: {
        id: tag.id,
        name: tag.name,
        color: tag.color || undefined,
      },
    }
  } catch (error) {
    console.error('Failed to update tag:', error)
    return {
      success: false,
      message: 'Failed to update tag',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Delete a tag
 */
export async function deleteTag(formData: FormData): Promise<TagResult> {
  const db = getDb()
  if (!db) return { success: false, message: 'Failed to delete tag', error: DB_UNAVAILABLE_ERROR }

  try {
    const id = formData.get('id') as string

    if (!id) {
      return {
        success: false,
        message: 'Tag ID is required',
        error: 'Missing tag ID',
      }
    }

    // Check if tag has assets
    const countRows = await db
      .select({ count: count() })
      .from(assetTags)
      .where(eq(assetTags.tagId, id))

    const assetCount = Number(countRows[0]?.count ?? 0)

    if (assetCount > 0) {
      return {
        success: false,
        message: 'Cannot delete tag with assets',
        error: `This tag is used on ${assetCount} asset(s). Remove it from all assets first.`,
      }
    }

    await db.delete(tagsTable).where(eq(tagsTable.id, id))

    revalidatePath('/settings')
    revalidatePath('/library')

    return {
      success: true,
      message: 'Tag deleted successfully',
    }
  } catch (error) {
    console.error('Failed to delete tag:', error)
    return {
      success: false,
      message: 'Failed to delete tag',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Apply tags to assets
 */
export async function applyTagsToAssets(
  assetIds: string[],
  tagIds: string[]
): Promise<{ success: boolean; message: string; error?: string }> {
  const db = getDb()
  if (!db) return { success: false, message: 'Failed to apply tags', error: DB_UNAVAILABLE_ERROR }

  try {
    if (assetIds.length === 0 || tagIds.length === 0) {
      return {
        success: false,
        message: 'No assets or tags provided',
        error: 'Both asset IDs and tag IDs are required',
      }
    }

    // Remove existing tags for these assets and tags (so the insert below is
    // never a no-op due to the composite PK conflict)
    await db
      .delete(assetTags)
      .where(and(inArray(assetTags.assetId, assetIds), inArray(assetTags.tagId, tagIds)))

    // Add new tag relationships
    const rows = assetIds.flatMap((assetId) => tagIds.map((tagId) => ({ assetId, tagId })))

    await db.insert(assetTags).values(rows).onConflictDoNothing()

    revalidatePath('/library')

    return {
      success: true,
      message: `Applied ${tagIds.length} tag(s) to ${assetIds.length} asset(s)`,
    }
  } catch (error) {
    console.error('Failed to apply tags:', error)
    return {
      success: false,
      message: 'Failed to apply tags',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Remove tags from assets
 */
export async function removeTagsFromAssets(
  assetIds: string[],
  tagIds: string[]
): Promise<{ success: boolean; message: string; error?: string }> {
  const db = getDb()
  if (!db) return { success: false, message: 'Failed to remove tags', error: DB_UNAVAILABLE_ERROR }

  try {
    if (assetIds.length === 0 || tagIds.length === 0) {
      return {
        success: false,
        message: 'No assets or tags provided',
        error: 'Both asset IDs and tag IDs are required',
      }
    }

    await db
      .delete(assetTags)
      .where(and(inArray(assetTags.assetId, assetIds), inArray(assetTags.tagId, tagIds)))

    revalidatePath('/library')

    return {
      success: true,
      message: `Removed ${tagIds.length} tag(s) from ${assetIds.length} asset(s)`,
    }
  } catch (error) {
    console.error('Failed to remove tags:', error)
    return {
      success: false,
      message: 'Failed to remove tags',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
