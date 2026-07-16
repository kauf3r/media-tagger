'use client'

import { useState, useEffect } from 'react'
import { Calendar as CalendarIcon, Search, X, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import { cn } from '@/lib/utils'
import type { LibraryFilters, DeviceFamily, Deliverable, Consent } from '@/app/actions/library'
import { getTags } from '@/app/actions/tags'

interface FiltersProps {
  projects: string[]
  onFiltersChange: (filters: LibraryFilters) => void
  className?: string
}

// device_family / deliverable / consent enum values, straight from the
// Drizzle schema (src/db/schema.ts) — no 'dslr' member exists there.
const deviceFamilies: DeviceFamily[] = ['mavic', 'mini3', 'gopro', 'iphone', 'unknown']
const deliverables: Deliverable[] = ['b_roll', 'hero', 'mapping', 'social', 'other']
const consentOptions: Consent[] = ['ok', 'restricted', 'unknown']

// date-fns is not installed — format(date, 'PPP') → e.g. "April 29, 1453"
function formatDatePPP(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

export function Filters({ projects, onFiltersChange, className }: FiltersProps) {
  const [filters, setFilters] = useState<LibraryFilters>({})
  const [isOpen, setIsOpen] = useState(false)
  const [availableTags, setAvailableTags] = useState<Array<{ id: string; name: string; color?: string }>>([])

  // Load available tags
  useEffect(() => {
    const loadTags = async () => {
      try {
        const result = await getTags()
        if (result.success) {
          setAvailableTags(result.tags.map(tag => ({
            id: tag.id,
            name: tag.name,
            color: tag.color
          })))
        }
      } catch (error) {
        console.error('Failed to load tags:', error)
      }
    }
    loadTags()
  }, [])

  const updateFilters = (newFilters: Partial<LibraryFilters>) => {
    const updated = { ...filters, ...newFilters }
    setFilters(updated)
    onFiltersChange(updated)
  }

  const clearFilters = () => {
    setFilters({})
    onFiltersChange({})
  }

  const activeFilterCount = Object.values(filters).filter(value => {
    if (Array.isArray(value)) return value.length > 0
    return value !== undefined && value !== null && value !== ''
  }).length

  return (
    <div className={cn("space-y-4", className)}>
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400 h-4 w-4" />
        <Input
          placeholder="Search filename, notes, payload, client, location..."
          value={filters.search || ''}
          onChange={(e) => updateFilters({ search: e.target.value || undefined })}
          className="pl-10"
        />
      </div>

      {/* Filter Toggle & Quick Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsOpen(!isOpen)}
          className="gap-2"
        >
          <Filter className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 w-5 rounded-full p-0 text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </Button>

        {/* Quick Filter Buttons */}
        <Button
          variant={filters.keeper === true ? "default" : "outline"}
          size="sm"
          onClick={() => updateFilters({ keeper: filters.keeper === true ? undefined : true })}
        >
          Keepers
        </Button>
        
        <Button
          variant={filters.featured === true ? "default" : "outline"}
          size="sm"
          onClick={() => updateFilters({ featured: filters.featured === true ? undefined : true })}
        >
          Featured
        </Button>
        
        <Button
          variant={filters.hasGps === true ? "default" : "outline"}
          size="sm"
          onClick={() => updateFilters({ hasGps: filters.hasGps === true ? undefined : true })}
        >
          Has GPS
        </Button>

        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="text-neutral-500 hover:text-neutral-700"
          >
            <X className="h-4 w-4 mr-1" />
            Clear
          </Button>
        )}
      </div>

      {/* Advanced Filters Panel */}
      {isOpen && (
        <div className="bg-neutral-50 rounded-lg p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Project Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Project</label>
              <Select
                value={filters.project || 'all'}
                onValueChange={(value) => updateFilters({ project: value === 'all' ? undefined : value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All projects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All projects</SelectItem>
                  {projects.map(project => (
                    <SelectItem key={project} value={project}>
                      {project}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date Range */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Date From</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !filters.dateFrom && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {filters.dateFrom ? formatDatePPP(filters.dateFrom) : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={filters.dateFrom}
                    onSelect={(date) => updateFilters({ dateFrom: date })}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Date To</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !filters.dateTo && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {filters.dateTo ? formatDatePPP(filters.dateTo) : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={filters.dateTo}
                    onSelect={(date) => updateFilters({ dateTo: date })}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Device Family Filters */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Device Family</label>
            <div className="flex flex-wrap gap-2">
              {deviceFamilies.map(device => (
                <label key={device} className="flex items-center space-x-2">
                  <Checkbox
                    checked={filters.deviceFamily?.includes(device) || false}
                    onCheckedChange={(checked) => {
                      const current = filters.deviceFamily || []
                      const updated = checked
                        ? [...current, device]
                        : current.filter(d => d !== device)
                      updateFilters({ deviceFamily: updated.length > 0 ? updated : undefined })
                    }}
                  />
                  <span className="text-sm capitalize">{device}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Deliverable Filters */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Deliverable</label>
            <div className="flex flex-wrap gap-2">
              {deliverables.map(deliverable => (
                <label key={deliverable} className="flex items-center space-x-2">
                  <Checkbox
                    checked={filters.deliverable?.includes(deliverable) || false}
                    onCheckedChange={(checked) => {
                      const current = filters.deliverable || []
                      const updated = checked
                        ? [...current, deliverable]
                        : current.filter(d => d !== deliverable)
                      updateFilters({ deliverable: updated.length > 0 ? updated : undefined })
                    }}
                  />
                  <span className="text-sm">{deliverable}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Consent Filters */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Consent Status</label>
            <div className="flex flex-wrap gap-2">
              {consentOptions.map(consent => (
                <label key={consent} className="flex items-center space-x-2">
                  <Checkbox
                    checked={filters.consent?.includes(consent) || false}
                    onCheckedChange={(checked) => {
                      const current = filters.consent || []
                      const updated = checked
                        ? [...current, consent]
                        : current.filter(c => c !== consent)
                      updateFilters({ consent: updated.length > 0 ? updated : undefined })
                    }}
                  />
                  <span className="text-sm capitalize">{consent}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Tags Filters */}
          {availableTags.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Tags</label>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {availableTags.map(tag => (
                  <label key={tag.id} className="flex items-center space-x-2">
                    <Checkbox
                      checked={filters.tags?.includes(tag.id) || false}
                      onCheckedChange={(checked) => {
                        const current = filters.tags || []
                        const updated = checked
                          ? [...current, tag.id]
                          : current.filter(t => t !== tag.id)
                        updateFilters({ tags: updated.length > 0 ? updated : undefined })
                      }}
                    />
                    <div
                      className="w-3 h-3 rounded-full border"
                      style={{ backgroundColor: tag.color || '#3b82f6' }}
                    />
                    <span className="text-sm">{tag.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Filters Display */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {filters.search && (
            <Badge variant="secondary" className="gap-1">
              Search: "{filters.search}"
              <button
                onClick={() => updateFilters({ search: undefined })}
                className="ml-1 hover:bg-neutral-200 rounded-full p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          
          {filters.project && (
            <Badge variant="secondary" className="gap-1">
              Project: {filters.project}
              <button
                onClick={() => updateFilters({ project: undefined })}
                className="ml-1 hover:bg-neutral-200 rounded-full p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.deviceFamily && filters.deviceFamily.length > 0 && (
            <Badge variant="secondary" className="gap-1">
              Devices: {filters.deviceFamily.join(', ')}
              <button
                onClick={() => updateFilters({ deviceFamily: undefined })}
                className="ml-1 hover:bg-neutral-200 rounded-full p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.deliverable && filters.deliverable.length > 0 && (
            <Badge variant="secondary" className="gap-1">
              Type: {filters.deliverable.join(', ')}
              <button
                onClick={() => updateFilters({ deliverable: undefined })}
                className="ml-1 hover:bg-neutral-200 rounded-full p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.tags && filters.tags.length > 0 && (
            <Badge variant="secondary" className="gap-1">
              Tags: {filters.tags.map(tagId => {
                const tag = availableTags.find(t => t.id === tagId)
                return tag?.name || tagId
              }).join(', ')}
              <button
                onClick={() => updateFilters({ tags: undefined })}
                className="ml-1 hover:bg-neutral-200 rounded-full p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
        </div>
      )}
    </div>
  )
}