'use client'

import { useState, useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog'
// import { ScrollArea } from '@/components/ui/scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import { Plus, Tag, X } from 'lucide-react'
import { getTags, createTag, applyTagsToAssets, removeTagsFromAssets } from '@/app/actions/tags'
import { useToast } from '@/hooks/use-toast'
import type { TagsResult } from '@/app/actions/tags'

interface TagSelectorProps {
  isOpen: boolean
  onClose: () => void
  selectedAssetIds: string[]
  existingTags?: Array<{ id: string; name: string; color?: string }>
}

export function TagSelector({ isOpen, onClose, selectedAssetIds, existingTags = [] }: TagSelectorProps) {
  const [availableTags, setAvailableTags] = useState<TagsResult['tags']>([])
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [newTagName, setNewTagName] = useState('')
  const [isCreatingTag, setIsCreatingTag] = useState(false)
  const [isApplying, setIsApplying] = useState(false)
  const { toast } = useToast()

  // Load available tags
  useEffect(() => {
    const loadTags = async () => {
      try {
        const result = await getTags()
        if (result.success) {
          setAvailableTags(result.tags)
        }
      } catch (error) {
        console.error('Failed to load tags:', error)
      }
    }

    if (isOpen) {
      loadTags()
      // Pre-select tags that are common to all selected assets
      const commonTagIds = existingTags.map(tag => tag.id)
      setSelectedTagIds(commonTagIds)
    }
  }, [isOpen, existingTags])

  // Create a new tag
  const handleCreateTag = async () => {
    if (!newTagName.trim()) return

    setIsCreatingTag(true)
    try {
      const formData = new FormData()
      formData.append('name', newTagName.trim())
      formData.append('color', '#3b82f6')

      const result = await createTag(formData)
      if (result.success && result.tag) {
        toast({
          title: 'Tag Created',
          description: result.message
        })
        setNewTagName('')
        // Refresh available tags
        const tagsResult = await getTags()
        if (tagsResult.success) {
          setAvailableTags(tagsResult.tags)
        }
        // Auto-select the new tag
        setSelectedTagIds(prev => [...prev, result.tag!.id])
      } else {
        toast({
          title: 'Failed to Create Tag',
          description: result.error || result.message,
          variant: 'destructive'
        })
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to create tag',
        variant: 'destructive'
      })
    } finally {
      setIsCreatingTag(false)
    }
  }

  // Toggle tag selection
  const handleTagToggle = (tagId: string) => {
    setSelectedTagIds(prev => 
      prev.includes(tagId) 
        ? prev.filter(id => id !== tagId)
        : [...prev, tagId]
    )
  }

  // Apply selected tags to assets
  const handleApply = async () => {
    setIsApplying(true)
    try {
      // Get currently applied tag IDs for these assets
      const currentTagIds = existingTags.map(tag => tag.id)
      
      // Find tags to add and remove
      const tagsToAdd = selectedTagIds.filter(id => !currentTagIds.includes(id))
      const tagsToRemove = currentTagIds.filter(id => !selectedTagIds.includes(id))

      // Apply changes
      const promises = []
      if (tagsToAdd.length > 0) {
        promises.push(applyTagsToAssets(selectedAssetIds, tagsToAdd))
      }
      if (tagsToRemove.length > 0) {
        promises.push(removeTagsFromAssets(selectedAssetIds, tagsToRemove))
      }

      const results = await Promise.all(promises)
      const failed = results.filter(r => !r.success)

      if (failed.length === 0) {
        toast({
          title: 'Tags Updated',
          description: `Updated tags for ${selectedAssetIds.length} asset(s)`
        })
        onClose()
      } else {
        toast({
          title: 'Partial Failure',
          description: 'Some tag operations failed',
          variant: 'destructive'
        })
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update tags',
        variant: 'destructive'
      })
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5" />
            Tag Assets
          </DialogTitle>
          <DialogDescription>
            Apply tags to {selectedAssetIds.length} selected asset(s).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Create new tag */}
          <div className="space-y-2">
            <Label>Create New Tag</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Tag name"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateTag()}
                className="flex-1"
              />
              <Button
                size="sm"
                onClick={handleCreateTag}
                disabled={!newTagName.trim() || isCreatingTag}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </div>
          </div>

          {/* Available tags */}
          <div className="space-y-2">
            <Label>Select Tags ({selectedTagIds.length} selected)</Label>
            <div className="h-48 border rounded p-2 overflow-y-auto">
              {availableTags.length === 0 ? (
                <p className="text-sm text-neutral-500 italic text-center py-4">
                  No tags available. Create one above.
                </p>
              ) : (
                <div className="space-y-1">
                  {availableTags.map(tag => (
                    <div key={tag.id} className="flex items-center gap-2 p-1 hover:bg-neutral-50 rounded">
                      <Checkbox
                        checked={selectedTagIds.includes(tag.id)}
                        onCheckedChange={() => handleTagToggle(tag.id)}
                      />
                      <div
                        className="w-3 h-3 rounded-full border"
                        style={{ backgroundColor: tag.color || '#3b82f6' }}
                      />
                      <span className="flex-1 text-sm">{tag.name}</span>
                      <span className="text-xs text-neutral-500">
                        {tag.assetCount}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Selected tags preview */}
          {selectedTagIds.length > 0 && (
            <div className="space-y-2">
              <Label>Selected Tags</Label>
              <div className="flex flex-wrap gap-1 p-2 border rounded min-h-[2rem]">
                {selectedTagIds.map(tagId => {
                  const tag = availableTags.find(t => t.id === tagId)
                  if (!tag) return null
                  return (
                    <Badge
                      key={tag.id}
                      variant="secondary"
                      className="text-xs gap-1"
                      style={{
                        backgroundColor: tag.color ? `${tag.color}20` : undefined,
                        borderColor: tag.color,
                        color: tag.color
                      }}
                    >
                      {tag.name}
                      <button
                        onClick={() => handleTagToggle(tag.id)}
                        className="hover:bg-neutral-200 rounded-full p-0.5"
                      >
                        <X className="h-2 w-2" />
                      </button>
                    </Badge>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleApply} 
            disabled={isApplying}
            className="gap-2"
          >
            <Tag className="h-4 w-4" />
            {isApplying ? 'Applying...' : 'Apply Tags'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}