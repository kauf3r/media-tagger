'use client'

import { useEffect, useCallback } from 'react'

interface UseLibraryShortcutsProps {
  selectedIds: string[]
  onToggleKeeper: (ids: string[]) => void
  onToggleFeatured: (ids: string[]) => void
  onOpenEditDialog: () => void
  onSelectAll: () => void
  onClearSelection: () => void
  isEditDialogOpen?: boolean
}

export function useLibraryShortcuts({
  selectedIds,
  onToggleKeeper,
  onToggleFeatured,
  onOpenEditDialog,
  onSelectAll,
  onClearSelection,
  isEditDialogOpen = false
}: UseLibraryShortcutsProps) {
  
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // Don't handle shortcuts when typing in inputs or if edit dialog is open
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement ||
      isEditDialogOpen
    ) {
      return
    }

    // Don't handle if modifier keys are pressed (except for Cmd+A)
    if (event.ctrlKey || event.altKey || event.shiftKey) {
      if (event.key === 'a' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        onSelectAll()
      }
      return
    }

    switch (event.key.toLowerCase()) {
      case 'k':
        if (selectedIds.length > 0) {
          event.preventDefault()
          onToggleKeeper(selectedIds)
        }
        break
      
      case 'f':
        if (selectedIds.length > 0) {
          event.preventDefault()
          onToggleFeatured(selectedIds)
        }
        break
      
      case 'e':
        if (selectedIds.length > 0) {
          event.preventDefault()
          onOpenEditDialog()
        }
        break
      
      case 'escape':
        event.preventDefault()
        onClearSelection()
        break
      
      default:
        break
    }
  }, [
    selectedIds,
    onToggleKeeper,
    onToggleFeatured,
    onOpenEditDialog,
    onSelectAll,
    onClearSelection,
    isEditDialogOpen
  ])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [handleKeyDown])

  // Return helpful info about shortcuts
  return {
    shortcuts: [
      { key: 'K', description: 'Toggle keeper status for selected items' },
      { key: 'F', description: 'Toggle featured status for selected items' },
      { key: 'E', description: 'Open edit dialog for selected items' },
      { key: 'Cmd+A', description: 'Select all items' },
      { key: 'Escape', description: 'Clear selection' },
    ],
    hasSelection: selectedIds.length > 0
  }
}