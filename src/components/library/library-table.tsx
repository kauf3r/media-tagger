'use client'

import { useState, useEffect, useOptimistic, useTransition } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  createColumnHelper,
  type ColumnDef,
  flexRender,
} from '@tanstack/react-table'
import { 
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { 
  ChevronLeft, 
  ChevronRight, 
  Star, 
  StarOff, 
  Heart, 
  HeartOff,
  MapPin,
  Play,
  Image as ImageIcon,
  Eye,
  Palette
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toggleKeeper, toggleFeatured } from '@/app/actions/library'
import type { LibraryResult } from '@/app/actions/library'

type Asset = LibraryResult['assets'][0]

// date-fns is not installed — format(date, 'MMM d, yyyy HH:mm') via Intl.
function formatCapturedAt(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

interface LibraryTableProps {
  initialData: LibraryResult
  onRowSelect?: (selectedIds: string[]) => void
  onAssetDetail?: (asset: Asset) => void
}

const columnHelper = createColumnHelper<Asset>()

export function LibraryTable({ initialData, onRowSelect, onAssetDetail }: LibraryTableProps) {
  const [data, setData] = useState(initialData)
  const [optimisticData, optimisticUpdate] = useOptimistic(
    data,
    (state, action: { type: 'toggleKeeper' | 'toggleFeatured'; id: string; value: boolean }) => {
      return {
        ...state,
        assets: state.assets.map(asset => 
          asset.id === action.id 
            ? { ...asset, [action.type === 'toggleKeeper' ? 'keeper' : 'featured']: action.value }
            : asset
        )
      }
    }
  )
  
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({})
  const [isPending, startTransition] = useTransition()
  const { toast } = useToast()

  // Get device family color
  const getDeviceColor = (family: string) => {
    const colors = {
      mavic: 'bg-blue-100 text-blue-800',
      mini3: 'bg-cyan-100 text-cyan-800', 
      gopro: 'bg-orange-100 text-orange-800',
      iphone: 'bg-gray-100 text-gray-800',
      dslr: 'bg-purple-100 text-purple-800',
      unknown: 'bg-neutral-100 text-neutral-800'
    }
    return colors[family as keyof typeof colors] || colors.unknown
  }

  // Handle keeper toggle
  const handleKeeperToggle = async (asset: Asset) => {
    const newValue = !asset.keeper
    
    optimisticUpdate({ type: 'toggleKeeper', id: asset.id, value: newValue })
    
    startTransition(async () => {
      const result = await toggleKeeper(asset.id)
      if (!result.success) {
        toast({
          title: 'Error',
          description: result.error || 'Failed to update keeper status',
          variant: 'destructive'
        })
        // Revert optimistic update
        setData(prev => ({
          ...prev,
          assets: prev.assets.map(a => 
            a.id === asset.id ? { ...a, keeper: asset.keeper } : a
          )
        }))
      } else {
        toast({
          title: newValue ? 'Added to keepers' : 'Removed from keepers',
          description: `"${asset.filename}" ${newValue ? 'marked' : 'unmarked'} as keeper`
        })
      }
    })
  }

  // Handle featured toggle
  const handleFeaturedToggle = async (asset: Asset) => {
    const newValue = !asset.featured
    
    optimisticUpdate({ type: 'toggleFeatured', id: asset.id, value: newValue })
    
    startTransition(async () => {
      const result = await toggleFeatured(asset.id)
      if (!result.success) {
        toast({
          title: 'Error',
          description: result.error || 'Failed to update featured status',
          variant: 'destructive'
        })
        // Revert optimistic update
        setData(prev => ({
          ...prev,
          assets: prev.assets.map(a => 
            a.id === asset.id ? { ...a, featured: asset.featured } : a
          )
        }))
      } else {
        toast({
          title: newValue ? 'Added to featured' : 'Removed from featured',
          description: `"${asset.filename}" ${newValue ? 'marked' : 'unmarked'} as featured`
        })
      }
    })
  }

  const columns: ColumnDef<Asset>[] = [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'thumbnail',
      header: '',
      cell: ({ row }) => {
        const asset = row.original
        // Generate thumbnail URL based on normalized filename
        const thumbnailFilename = asset.filename.replace(/\.[^.]+$/, '.jpg')
        const thumbnailUrl = `/api/thumbnails/${asset.project}/thumbnails/${thumbnailFilename}`
        
        return (
          <div className="w-16 h-12 bg-neutral-100 rounded overflow-hidden">
            <img 
              src={thumbnailUrl}
              alt={`Thumbnail for ${asset.filename}`}
              className="w-full h-full object-cover"
              onError={(e) => {
                // Fallback to icon if thumbnail fails to load
                e.currentTarget.style.display = 'none'
                e.currentTarget.nextElementSibling?.classList.remove('hidden')
              }}
            />
            <div className="hidden w-full h-full flex items-center justify-center">
              {asset.captureType === 'video' ? (
                <Play className="w-4 h-4 text-neutral-500" />
              ) : (
                <ImageIcon className="w-4 h-4 text-neutral-500" />
              )}
            </div>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: 'filename',
      header: 'Filename',
      cell: ({ row }) => {
        const asset = row.original
        return (
          <div className="space-y-1">
            <div className="font-medium text-sm truncate max-w-xs">
              {asset.filename}
            </div>
            <div className="text-xs text-neutral-500">
              {asset.capturedAt ? formatCapturedAt(new Date(asset.capturedAt)) : '—'}
            </div>
          </div>
        )
      },
    },
    {
      accessorKey: 'deviceFamily',
      header: 'Device',
      cell: ({ row }) => {
        const asset = row.original
        return (
          <div className="space-y-1">
            <Badge variant="secondary" className={cn("text-xs", getDeviceColor(asset.deviceFamily))}>
              {asset.deviceFamily}
            </Badge>
            {asset.deviceModel && (
              <div className="text-xs text-neutral-500 truncate max-w-32">
                {asset.deviceModel}
              </div>
            )}
          </div>
        )
      },
    },
    {
      accessorKey: 'project',
      header: 'Project',
      cell: ({ row }) => {
        const asset = row.original
        return (
          <div className="space-y-1">
            <div className="text-sm font-medium">{asset.project}</div>
            {asset.deliverable && (
              <Badge variant="outline" className="text-xs">
                {asset.deliverable}
              </Badge>
            )}
          </div>
        )
      },
    },
    {
      accessorKey: 'metadata',
      header: 'Info',
      cell: ({ row }) => {
        const asset = row.original
        return (
          <div className="flex flex-wrap gap-1">
            {asset.hasGps && (
              <Badge variant="secondary" className="text-xs bg-green-100 text-green-800">
                <MapPin className="w-3 h-3 mr-1" />
                GPS
              </Badge>
            )}
            {asset.needsColor && (
              <Badge variant="secondary" className="text-xs bg-yellow-100 text-yellow-800">
                <Palette className="w-3 h-3 mr-1" />
                Color
              </Badge>
            )}
            {asset.consent === 'restricted' && (
              <Badge variant="secondary" className="text-xs bg-red-100 text-red-800">
                Restricted
              </Badge>
            )}
          </div>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: 'tags',
      header: 'Tags',
      cell: ({ row }) => {
        const asset = row.original
        return (
          <div className="flex flex-wrap gap-1 max-w-48">
            {asset.tags && asset.tags.length > 0 ? (
              asset.tags.map(tag => (
                <Badge
                  key={tag.id}
                  variant="secondary"
                  className="text-xs px-2 py-0.5"
                  style={{
                    backgroundColor: tag.color ? `${tag.color}20` : undefined,
                    borderColor: tag.color,
                    color: tag.color
                  }}
                >
                  {tag.name}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-neutral-400 italic">No tags</span>
            )}
          </div>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: 'actions',
      header: 'Status',
      cell: ({ row }) => {
        const asset = row.original
        return (
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleKeeperToggle(asset)}
              disabled={isPending}
              className={cn(
                "h-8 w-8 p-0",
                asset.keeper ? "text-red-600 hover:text-red-700" : "text-neutral-400 hover:text-red-600"
              )}
            >
              {asset.keeper ? <Heart className="w-4 h-4 fill-current" /> : <HeartOff className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleFeaturedToggle(asset)}
              disabled={isPending}
              className={cn(
                "h-8 w-8 p-0",
                asset.featured ? "text-yellow-600 hover:text-yellow-700" : "text-neutral-400 hover:text-yellow-600"
              )}
            >
              {asset.featured ? <Star className="w-4 h-4 fill-current" /> : <StarOff className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onAssetDetail?.(asset)}
              className="h-8 w-8 p-0 text-neutral-400 hover:text-neutral-600"
            >
              <Eye className="w-4 h-4" />
            </Button>
          </div>
        )
      },
      enableSorting: false,
    },
  ]

  const table = useReactTable({
    data: optimisticData.assets,
    columns,
    getCoreRowModel: getCoreRowModel(),
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    state: {
      rowSelection,
    },
  })

  // Notify parent of selection changes
  useEffect(() => {
    const selectedIds = table.getFilteredSelectedRowModel().rows.map(row => row.original.id)
    onRowSelect?.(selectedIds)
  }, [rowSelection, table]) // Remove onRowSelect from deps to prevent infinite loop

  return (
    <div className="space-y-4">
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className="hover:bg-neutral-50"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="py-3">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No assets found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between space-x-2 py-4">
        <div className="text-sm text-neutral-500">
          {table.getFilteredSelectedRowModel().rows.length > 0 && (
            <span className="mr-4">{table.getFilteredSelectedRowModel().rows.length} of {optimisticData.assets.length} row(s) selected</span>
          )}
          Page {optimisticData.currentPage} of {optimisticData.pageCount} ({optimisticData.totalCount} total)
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            disabled={optimisticData.currentPage <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={optimisticData.currentPage >= optimisticData.pageCount}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}