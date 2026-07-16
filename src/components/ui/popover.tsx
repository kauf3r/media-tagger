'use client'

import * as React from "react"

import { cn } from "@/lib/utils"

// NOTE: standard shadcn Popover wraps @radix-ui/react-popover, which is not
// in package.json (not installed by the DB-foundation wave, and this pass
// may not add new deps). This is a minimal self-contained popover — click
// the trigger to toggle, click outside to close. Swap for the real
// Radix-backed component if/when that dependency lands.

interface PopoverContextValue {
  open: boolean
  setOpen: (open: boolean) => void
}

const PopoverContext = React.createContext<PopoverContextValue | null>(null)

function usePopoverContext(): PopoverContextValue {
  const ctx = React.useContext(PopoverContext)
  if (!ctx) throw new Error("Popover.* components must be used within <Popover>")
  return ctx
}

export function Popover({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open) return
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [open])

  return (
    <PopoverContext.Provider value={{ open, setOpen }}>
      <div ref={containerRef} className="relative inline-block">
        {children}
      </div>
    </PopoverContext.Provider>
  )
}

export interface PopoverTriggerProps {
  asChild?: boolean
  children: React.ReactElement<{ onClick?: (event: React.MouseEvent) => void }>
}

export function PopoverTrigger({ asChild, children }: PopoverTriggerProps) {
  const { open, setOpen } = usePopoverContext()

  const handleClick = (event: React.MouseEvent) => {
    children.props.onClick?.(event)
    setOpen(!open)
  }

  if (asChild) {
    return React.cloneElement(children, { onClick: handleClick })
  }

  return (
    <button type="button" onClick={handleClick}>
      {children}
    </button>
  )
}

export interface PopoverContentProps extends React.HTMLAttributes<HTMLDivElement> {
  align?: "start" | "center" | "end"
}

export function PopoverContent({ className, align = "center", children, ...props }: PopoverContentProps) {
  const { open } = usePopoverContext()
  if (!open) return null

  return (
    <div
      className={cn(
        "absolute z-50 mt-2 rounded-md border bg-popover text-popover-foreground shadow-md outline-none",
        align === "start" && "left-0",
        align === "end" && "right-0",
        align === "center" && "left-1/2 -translate-x-1/2",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
