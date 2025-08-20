'use client'

import { useState, useEffect } from 'react'
import ProtectedLayout from '@/components/auth/protected-layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { Save, FolderOpen, Tag, Plus, Edit, Trash2, X } from 'lucide-react'
import { getMediaVaultPath } from '@/lib/export'
import { getTags, createTag, updateTag, deleteTag } from '@/app/actions/tags'
import type { TagsResult } from '@/app/actions/tags'

interface Settings {
  mediaVaultPath: string
  defaultProject: string
}

interface EditTagFormProps {
  tag: {
    id: string
    name: string
    color?: string
    assetCount: number
  }
  onSave: (id: string, name: string, color: string) => void
  onCancel: () => void
}

function EditTagForm({ tag, onSave, onCancel }: EditTagFormProps) {
  const [name, setName] = useState(tag.name)
  const [color, setColor] = useState(tag.color || '#3b82f6')

  const handleSave = () => {
    if (name.trim()) {
      onSave(tag.id, name.trim(), color)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave()
    } else if (e.key === 'Escape') {
      onCancel()
    }
  }

  return (
    <>
      <div
        className="w-4 h-4 rounded-full border"
        style={{ backgroundColor: color }}
      />
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={handleKeyDown}
        className="flex-1 h-8 text-sm"
        autoFocus
      />
      <input
        type="color"
        value={color}
        onChange={(e) => setColor(e.target.value)}
        className="w-8 h-8 rounded border cursor-pointer"
      />
      <Button
        variant="ghost"
        size="sm"
        onClick={handleSave}
        className="h-8 w-8 p-0 text-green-600"
      >
        <Save className="h-3 w-3" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={onCancel}
        className="h-8 w-8 p-0"
      >
        <X className="h-3 w-3" />
      </Button>
    </>
  )
}

function SettingsPage() {
  const [settings, setSettings] = useState<Settings>({
    mediaVaultPath: '',
    defaultProject: ''
  })
  const [isSaving, setIsSaving] = useState(false)
  const [tags, setTags] = useState<TagsResult['tags']>([])
  const [isEditingTag, setIsEditingTag] = useState<string | null>(null)
  const [newTagName, setNewTagName] = useState('')
  const [newTagColor, setNewTagColor] = useState('#3b82f6')
  const { toast } = useToast()

  // Load settings on mount
  useEffect(() => {
    const loadSettings = () => {
      const defaultMediaVaultPath = getMediaVaultPath()
      const savedSettings = localStorage.getItem('media-tagger-settings')
      
      if (savedSettings) {
        try {
          const parsed = JSON.parse(savedSettings)
          setSettings({
            mediaVaultPath: parsed.mediaVaultPath || defaultMediaVaultPath,
            defaultProject: parsed.defaultProject || ''
          })
        } catch (error) {
          console.error('Failed to parse settings:', error)
          setSettings({
            mediaVaultPath: defaultMediaVaultPath,
            defaultProject: ''
          })
        }
      } else {
        setSettings({
          mediaVaultPath: defaultMediaVaultPath,
          defaultProject: ''
        })
      }
    }

    loadSettings()
    loadTags()
  }, [])

  // Load tags
  const loadTags = async () => {
    try {
      const result = await getTags()
      if (result.success) {
        setTags(result.tags)
      }
    } catch (error) {
      console.error('Failed to load tags:', error)
    }
  }

  // Save settings
  const handleSave = async () => {
    setIsSaving(true)
    try {
      localStorage.setItem('media-tagger-settings', JSON.stringify(settings))
      toast({
        title: 'Settings Saved',
        description: 'Your preferences have been saved successfully.'
      })
    } catch (error) {
      toast({
        title: 'Save Failed',
        description: 'Failed to save settings. Please try again.',
        variant: 'destructive'
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Reset to defaults
  const handleReset = () => {
    const defaultMediaVaultPath = getMediaVaultPath()
    setSettings({
      mediaVaultPath: defaultMediaVaultPath,
      defaultProject: ''
    })
  }

  // Tag management handlers
  const handleCreateTag = async () => {
    if (!newTagName.trim()) return

    const formData = new FormData()
    formData.append('name', newTagName.trim())
    formData.append('color', newTagColor)

    const result = await createTag(formData)
    if (result.success) {
      toast({
        title: 'Tag Created',
        description: result.message
      })
      setNewTagName('')
      setNewTagColor('#3b82f6')
      await loadTags()
    } else {
      toast({
        title: 'Failed to Create Tag',
        description: result.error || result.message,
        variant: 'destructive'
      })
    }
  }

  const handleUpdateTag = async (tagId: string, name: string, color: string) => {
    const formData = new FormData()
    formData.append('id', tagId)
    formData.append('name', name)
    formData.append('color', color)

    const result = await updateTag(formData)
    if (result.success) {
      toast({
        title: 'Tag Updated',
        description: result.message
      })
      setIsEditingTag(null)
      await loadTags()
    } else {
      toast({
        title: 'Failed to Update Tag',
        description: result.error || result.message,
        variant: 'destructive'
      })
    }
  }

  const handleDeleteTag = async (tagId: string) => {
    if (!confirm('Are you sure you want to delete this tag?')) return

    const formData = new FormData()
    formData.append('id', tagId)

    const result = await deleteTag(formData)
    if (result.success) {
      toast({
        title: 'Tag Deleted',
        description: result.message
      })
      await loadTags()
    } else {
      toast({
        title: 'Failed to Delete Tag',
        description: result.error || result.message,
        variant: 'destructive'
      })
    }
  }

  return (
    <ProtectedLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Settings</h1>
          <p className="text-sm text-neutral-500">
            Configure default paths and project settings for media processing.
          </p>
        </div>

        <div className="max-w-2xl space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderOpen className="h-5 w-5" />
                Media Storage
              </CardTitle>
              <CardDescription>
                Configure where your processed media files will be stored.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="mediaVaultPath">MediaVault Path</Label>
                <Input
                  id="mediaVaultPath"
                  value={settings.mediaVaultPath}
                  onChange={(e) => setSettings(prev => ({ ...prev, mediaVaultPath: e.target.value }))}
                  placeholder={`${process.env.HOME}/MediaVault`}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-neutral-500">
                  Base directory where all project folders will be created.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Project Defaults</CardTitle>
              <CardDescription>
                Set default values to speed up your workflow.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="defaultProject">Default Project Name</Label>
                <Input
                  id="defaultProject"
                  value={settings.defaultProject}
                  onChange={(e) => setSettings(prev => ({ ...prev, defaultProject: e.target.value }))}
                  placeholder="my-project"
                />
                <p className="text-xs text-neutral-500">
                  This will be pre-filled when starting new ingests.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tag className="h-5 w-5" />
                Tag Management
              </CardTitle>
              <CardDescription>
                Create and manage custom tags for organizing your media assets.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Create new tag */}
              <div className="flex gap-2">
                <Input
                  placeholder="Tag name (e.g., aerial, portrait)"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateTag()}
                  className="flex-1"
                />
                <input
                  type="color"
                  value={newTagColor}
                  onChange={(e) => setNewTagColor(e.target.value)}
                  className="w-12 h-10 rounded border border-neutral-300 cursor-pointer"
                  title="Tag color"
                />
                <Button onClick={handleCreateTag} size="sm" className="gap-2">
                  <Plus className="h-4 w-4" />
                  Add Tag
                </Button>
              </div>

              {/* Existing tags */}
              <div className="space-y-2">
                <Label>Existing Tags ({tags.length})</Label>
                {tags.length === 0 ? (
                  <p className="text-sm text-neutral-500 italic">
                    No tags created yet. Create your first tag above.
                  </p>
                ) : (
                  <div className="grid gap-2 max-h-48 overflow-y-auto">
                    {tags.map((tag) => (
                      <div key={tag.id} className="flex items-center gap-2 p-2 border rounded">
                        {isEditingTag === tag.id ? (
                          <EditTagForm
                            tag={tag}
                            onSave={handleUpdateTag}
                            onCancel={() => setIsEditingTag(null)}
                          />
                        ) : (
                          <>
                            <div
                              className="w-4 h-4 rounded-full border"
                              style={{ backgroundColor: tag.color || '#3b82f6' }}
                            />
                            <span className="flex-1 text-sm font-medium">{tag.name}</span>
                            <span className="text-xs text-neutral-500">
                              {tag.assetCount} assets
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setIsEditingTag(tag.id)}
                              className="h-8 w-8 p-0"
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteTag(tag.id)}
                              disabled={tag.assetCount > 0}
                              className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button onClick={handleSave} disabled={isSaving} className="gap-2">
              <Save className="h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save Settings'}
            </Button>
            <Button variant="outline" onClick={handleReset}>
              Reset to Defaults
            </Button>
          </div>
        </div>
      </div>
    </ProtectedLayout>
  )
}

export default SettingsPage
