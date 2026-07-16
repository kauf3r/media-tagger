'use client'

import * as React from "react"

import { cn } from "@/lib/utils"

export interface CalendarProps {
  mode?: "single"
  selected?: Date
  onSelect?: (date: Date | undefined) => void
  initialFocus?: boolean
  className?: string
}

/**
 * Placeholder Calendar — react-day-picker is not installed (M1 keeps the
 * repo's pinned dep set as-is; adding it is a deliberate later decision).
 * Renders a native date input rather than a day-grid, but keeps the same
 * `mode="single" / selected / onSelect` contract filters.tsx already uses,
 * so swapping in the real shadcn Calendar (react-day-picker) later is a
 * drop-in replacement.
 */
export function Calendar({ selected, onSelect, initialFocus, className }: CalendarProps) {
  const value = selected ? toDateInputValue(selected) : ""

  return (
    <input
      type="date"
      autoFocus={initialFocus}
      className={cn(
        "rounded-md border-0 p-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        className
      )}
      value={value}
      onChange={(event) => {
        const raw = event.target.value
        onSelect?.(raw ? new Date(`${raw}T00:00:00`) : undefined)
      }}
    />
  )
}

function toDateInputValue(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}
