'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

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
  color: z.string().optional()
})

const UpdateTagSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(50).trim(),
  color: z.string().optional()
})

/**
 * Get all tags with asset counts
 */
export async function getTags(): Promise<TagsResult> {
  try {
    const tags = await prisma.tag.findMany({
      include: {
        _count: {
          select: { assetTags: true }
        }
      },
      orderBy: { name: 'asc' }
    })

    return {
      success: true,
      tags: tags.map(tag => ({
        id: tag.id,
        name: tag.name,
        color: tag.color || undefined,
        assetCount: tag._count.assetTags
      }))
    }
  } catch (error) {
    console.error('Failed to get tags:', error)
    return {
      success: false,
      tags: [],
      error: 'Failed to fetch tags'
    }
  }
}

/**
 * Create a new tag
 */
export async function createTag(formData: FormData): Promise<TagResult> {
  try {
    const data = CreateTagSchema.parse({
      name: formData.get('name'),
      color: formData.get('color') || undefined
    })

    // Check if tag already exists
    const existing = await prisma.tag.findFirst({
      where: { name: { equals: data.name, mode: 'insensitive' } }
    })

    if (existing) {
      return {
        success: false,
        message: 'Tag already exists',
        error: 'A tag with this name already exists'
      }
    }

    const tag = await prisma.tag.create({
      data: {
        name: data.name,
        color: data.color
      }
    })

    revalidatePath('/settings')
    revalidatePath('/library')

    return {
      success: true,
      message: 'Tag created successfully',
      tag: {
        id: tag.id,
        name: tag.name,
        color: tag.color || undefined
      }
    }
  } catch (error) {
    console.error('Failed to create tag:', error)
    return {
      success: false,
      message: 'Failed to create tag',
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

/**
 * Update an existing tag
 */
export async function updateTag(formData: FormData): Promise<TagResult> {
  try {
    const data = UpdateTagSchema.parse({
      id: formData.get('id'),
      name: formData.get('name'),
      color: formData.get('color') || undefined
    })

    // Check if another tag has this name
    const existing = await prisma.tag.findFirst({
      where: { 
        name: { equals: data.name, mode: 'insensitive' },
        id: { not: data.id }
      }
    })

    if (existing) {
      return {
        success: false,
        message: 'Tag name already exists',
        error: 'Another tag with this name already exists'
      }
    }

    const tag = await prisma.tag.update({
      where: { id: data.id },
      data: {
        name: data.name,
        color: data.color
      }
    })

    revalidatePath('/settings')
    revalidatePath('/library')

    return {
      success: true,
      message: 'Tag updated successfully',
      tag: {
        id: tag.id,
        name: tag.name,
        color: tag.color || undefined
      }
    }
  } catch (error) {
    console.error('Failed to update tag:', error)
    return {
      success: false,
      message: 'Failed to update tag',
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

/**
 * Delete a tag
 */
export async function deleteTag(formData: FormData): Promise<TagResult> {
  try {
    const id = formData.get('id') as string
    
    if (!id) {
      return {
        success: false,
        message: 'Tag ID is required',
        error: 'Missing tag ID'
      }
    }

    // Check if tag has assets
    const assetCount = await prisma.assetTag.count({
      where: { tagId: id }
    })

    if (assetCount > 0) {
      return {
        success: false,
        message: 'Cannot delete tag with assets',
        error: `This tag is used on ${assetCount} asset(s). Remove it from all assets first.`
      }
    }

    await prisma.tag.delete({
      where: { id }
    })

    revalidatePath('/settings')
    revalidatePath('/library')

    return {
      success: true,
      message: 'Tag deleted successfully'
    }
  } catch (error) {
    console.error('Failed to delete tag:', error)
    return {
      success: false,
      message: 'Failed to delete tag',
      error: error instanceof Error ? error.message : 'Unknown error'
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
  try {
    if (assetIds.length === 0 || tagIds.length === 0) {
      return {
        success: false,
        message: 'No assets or tags provided',
        error: 'Both asset IDs and tag IDs are required'
      }
    }

    // Remove existing tags for these assets and tags
    await prisma.assetTag.deleteMany({
      where: {
        assetId: { in: assetIds },
        tagId: { in: tagIds }
      }
    })

    // Add new tag relationships
    const assetTags = assetIds.flatMap(assetId =>
      tagIds.map(tagId => ({ assetId, tagId }))
    )

    await prisma.assetTag.createMany({
      data: assetTags,
      skipDuplicates: true
    })

    revalidatePath('/library')

    return {
      success: true,
      message: `Applied ${tagIds.length} tag(s) to ${assetIds.length} asset(s)`
    }
  } catch (error) {
    console.error('Failed to apply tags:', error)
    return {
      success: false,
      message: 'Failed to apply tags',
      error: error instanceof Error ? error.message : 'Unknown error'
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
  try {
    if (assetIds.length === 0 || tagIds.length === 0) {
      return {
        success: false,
        message: 'No assets or tags provided',
        error: 'Both asset IDs and tag IDs are required'
      }
    }

    await prisma.assetTag.deleteMany({
      where: {
        assetId: { in: assetIds },
        tagId: { in: tagIds }
      }
    })

    revalidatePath('/library')

    return {
      success: true,
      message: `Removed ${tagIds.length} tag(s) from ${assetIds.length} asset(s)`
    }
  } catch (error) {
    console.error('Failed to remove tags:', error)
    return {
      success: false,
      message: 'Failed to remove tags',
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}