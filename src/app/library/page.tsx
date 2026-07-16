'use client'

import { useState, useEffect, useTransition, useCallback } from 'react'
import ProtectedLayout from '@/components/auth/protected-layout'
import { LibraryTable } from '@/components/library/library-table'
import { Filters } from '@/components/library/filters'
import { BatchEditBar } from '@/components/library/batch-edit-bar'
import { AssetDetailDrawer } from '@/components/library/asset-detail-drawer'
import { TagSelector } from '@/components/library/tag-selector'
import { useToast } from '@/hooks/use-toast'
import { useLibraryShortcuts } from '@/hooks/use-library-shortcuts'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { 
  getAssets, 
  getProjects, 
  toggleKeeper, 
  toggleFeatured,
  type LibraryFilters,
  type LibraryResult 
} from '@/app/actions/library'
import { exportAssetsAsJSON, exportAssetsAsCSV } from '@/app/actions/export'
import { Keyboard, RefreshCw, Download, FileText, Table } from 'lucide-react'

type Asset = LibraryResult['assets'][0]

function LibraryPage() {
  const [data, setData] = useState<LibraryResult | null>(null)
  const [projects, setProjects] = useState<string[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isTagSelectorOpen, setIsTagSelectorOpen] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [filters, setFilters] = useState<LibraryFilters>({})
  const [isPending, startTransition] = useTransition()
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  // Load (or reload) the library data + project list for the current filters
  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const [assetsData, projectsData] = await Promise.all([
        getAssets(filters, { page: 1, pageSize: 20 }),
        getProjects()
      ])
      setData(assetsData)
      setProjects(projectsData)
    } catch (error) {
      console.error('Error loading library data:', error)
      toast({
        title: 'Error',
        description: 'Failed to load library data',
        variant: 'destructive'
      })
    } finally {
      setLoading(false)
    }
  }, [filters, toast])

  // Load initial data (and re-load whenever filters change)
  useEffect(() => {
    loadData()
  }, [loadData])

  // Handle filter changes
  const handleFiltersChange = useCallback((newFilters: LibraryFilters) => {
    setFilters(newFilters)
    setSelectedIds([]) // Clear selection when filters change
  }, [])

  // Handle refresh
  const handleRefresh = useCallback(() => {
    startTransition(async () => {
      try {
        const assetsData = await getAssets(filters, { page: 1, pageSize: 20 })
        setData(assetsData)
        setSelectedIds([])
        toast({
          title: 'Refreshed',
          description: 'Library data updated'
        })
      } catch (error) {
        toast({
          title: 'Error',
          description: 'Failed to refresh data',
          variant: 'destructive'
        })
      }
    })
  }, [filters, toast])

  // Handle export to JSON
  const handleExportJSON = useCallback(() => {
    startTransition(async () => {
      try {
        const result = await exportAssetsAsJSON(filters)
        if (result.success) {
          toast({
            title: 'Export Successful',
            description: `${result.message} → ${result.localPath}`
          })
        } else {
          toast({
            title: 'Export Failed',
            description: result.message,
            variant: 'destructive'
          })
        }
      } catch (error) {
        toast({
          title: 'Export Error',
          description: 'Failed to export JSON',
          variant: 'destructive'
        })
      }
    })
  }, [filters, toast])

  // Handle export to CSV
  const handleExportCSV = useCallback(() => {
    startTransition(async () => {
      try {
        const result = await exportAssetsAsCSV(filters)
        if (result.success) {
          toast({
            title: 'Export Successful',
            description: `${result.message} → ${result.localPath}`
          })
        } else {
          toast({
            title: 'Export Failed',
            description: result.message,
            variant: 'destructive'
          })
        }
      } catch (error) {
        toast({
          title: 'Export Error',
          description: 'Failed to export CSV',
          variant: 'destructive'
        })
      }
    })
  }, [filters, toast])

  // Asset detail handler
  const handleAssetDetail = useCallback((asset: Asset) => {
    setSelectedAsset(asset)
    setIsDetailOpen(true)
  }, [])

  // Row selection handler
  const handleRowSelect = useCallback((ids: string[]) => {
    setSelectedIds(ids)
  }, [])

  // Batch toggle handlers for keyboard shortcuts
  const handleBatchToggleKeeper = useCallback(async (ids: string[]) => {
    startTransition(async () => {
      try {
        for (const id of ids) {
          const result = await toggleKeeper(id)
          if (!result.success) {
            toast({
              title: 'Error',
              description: `Failed to toggle keeper for some items`,
              variant: 'destructive'
            })
            return
          }
        }
        toast({
          title: 'Success', 
          description: `Updated keeper status for ${ids.length} items`
        })
        // Refresh data
        await loadData()
      } catch (error) {
        toast({
          title: 'Error',
          description: 'Failed to update keeper status',
          variant: 'destructive'
        })
      }
    })
  }, [toast, loadData])

  const handleBatchToggleFeatured = useCallback(async (ids: string[]) => {
    startTransition(async () => {
      try {
        for (const id of ids) {
          const result = await toggleFeatured(id)
          if (!result.success) {
            toast({
              title: 'Error',
              description: `Failed to toggle featured for some items`,
              variant: 'destructive'
            })
            return
          }
        }
        toast({
          title: 'Success',
          description: `Updated featured status for ${ids.length} items`
        })
        // Refresh data
        await loadData()
      } catch (error) {
        toast({
          title: 'Error', 
          description: 'Failed to update featured status',
          variant: 'destructive'
        })
      }
    })
  }, [toast, loadData])

  const handleSelectAll = useCallback(() => {
    if (data?.assets) {
      const allIds = data.assets.map(asset => asset.id)
      setSelectedIds(allIds)
    }
  }, [data])

  const handleClearSelection = useCallback(() => {
    setSelectedIds([])
  }, [])

  const handleOpenEditDialog = useCallback(() => {
    if (selectedIds.length > 0) {
      setIsTagSelectorOpen(true)
    } else {
      toast({
        title: 'No Selection',
        description: 'Select assets to tag them'
      })
    }
  }, [selectedIds.length, toast])

  // Setup keyboard shortcuts
  useLibraryShortcuts({
    selectedIds,
    onToggleKeeper: handleBatchToggleKeeper,
    onToggleFeatured: handleBatchToggleFeatured,
    onOpenEditDialog: handleOpenEditDialog,
    onSelectAll: handleSelectAll,
    onClearSelection: handleClearSelection,
    isEditDialogOpen: false
  })

  // Show loading state
  if (loading) {
    return (
      <ProtectedLayout>
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold">Library</h1>
          </div>
          <div className="flex items-center justify-center h-64">
            <div className="text-center text-neutral-500">
              <RefreshCw className="h-8 w-8 mx-auto mb-2 animate-spin" />
              <p>Loading library...</p>
            </div>
          </div>
        </div>
      </ProtectedLayout>
    )
  }

  return (
    <ProtectedLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Library</h1>
            {data && (
              <p className="text-sm text-neutral-500">
                {data.totalCount} assets across {projects.length} projects
              </p>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportJSON}
              disabled={isPending}
              className="gap-2"
            >
              <FileText className="h-4 w-4" />
              Export JSON
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              disabled={isPending}
              className="gap-2"
            >
              <Table className="h-4 w-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isPending}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isPending ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Filters
          projects={projects}
          onFiltersChange={handleFiltersChange}
        />

        {/* Selection Summary */}
        {selectedIds.length > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-sm text-blue-800">
              <strong>{selectedIds.length}</strong> asset{selectedIds.length !== 1 ? 's' : ''} selected.
            </p>
          </div>
        )}

        {/* Library Table */}
        {data && (
          <LibraryTable
            initialData={data}
            onRowSelect={handleRowSelect}
            onAssetDetail={handleAssetDetail}
          />
        )}

        {/* Batch Edit Bar */}
        {selectedIds.length > 0 && (
          <BatchEditBar
            selectedIds={selectedIds}
            projects={projects}
            onClose={() => setSelectedIds([])}
            onUpdate={handleRefresh}
          />
        )}

        {/* Asset Detail Drawer */}
        <AssetDetailDrawer
          asset={selectedAsset}
          projects={projects}
          isOpen={isDetailOpen}
          onClose={() => {
            setIsDetailOpen(false)
            setSelectedAsset(null)
          }}
          onUpdate={handleRefresh}
        />

        {/* Tag Selector */}
        <TagSelector
          isOpen={isTagSelectorOpen}
          onClose={() => setIsTagSelectorOpen(false)}
          selectedAssetIds={selectedIds}
          existingTags={[]} // TODO: Get common tags from selected assets
        />
      </div>
    </ProtectedLayout>
  )
}

export default LibraryPage
