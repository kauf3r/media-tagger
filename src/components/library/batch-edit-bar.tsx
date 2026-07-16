'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { X, Check } from 'lucide-react'
import { updateAssets, type Deliverable, type Consent } from '@/app/actions/library'

interface BatchEditBarProps {
  selectedIds: string[]
  projects: string[]
  onClose: () => void
  onUpdate: () => void
}

const deliverables: Deliverable[] = ['b_roll', 'hero', 'mapping', 'social', 'other']
const consentOptions: Consent[] = ['ok', 'restricted', 'unknown']

/**
 * Minimal batch-edit bar: bulk-assign project/deliverable/consent to every
 * currently-selected asset. Keeper/featured toggles are handled per-row
 * elsewhere (library-table.tsx) so this stays focused on the fields that
 * only make sense in bulk.
 */
export function BatchEditBar({ selectedIds, projects, onClose, onUpdate }: BatchEditBarProps) {
  const [project, setProject] = useState<string | undefined>(undefined)
  const [deliverable, setDeliverable] = useState<Deliverable | undefined>(undefined)
  const [consent, setConsent] = useState<Consent | undefined>(undefined)
  const [isPending, startTransition] = useTransition()
  const { toast } = useToast()

  const handleApply = () => {
    const data: Record<string, unknown> = {}
    if (project) data.project = project
    if (deliverable) data.deliverable = deliverable
    if (consent) data.consent = consent

    if (Object.keys(data).length === 0) {
      toast({ title: 'Nothing to apply', description: 'Pick at least one field to update' })
      return
    }

    startTransition(async () => {
      const formData = new FormData()
      formData.append('ids', JSON.stringify(selectedIds))
      formData.append('data', JSON.stringify(data))

      const result = await updateAssets(formData)
      if (result.success) {
        toast({
          title: 'Batch update applied',
          description: `Updated ${selectedIds.length} asset(s)`,
        })
        onUpdate()
        onClose()
      } else {
        toast({
          title: 'Batch update failed',
          description: result.error || 'Failed to update assets',
          variant: 'destructive',
        })
      }
    })
  }

  return (
    <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-lg border bg-white p-3 shadow-lg">
      <Badge variant="secondary">{selectedIds.length} selected</Badge>

      <Select value={project} onValueChange={setProject}>
        <SelectTrigger className="w-40">
          <SelectValue placeholder="Set project" />
        </SelectTrigger>
        <SelectContent>
          {projects.map((p) => (
            <SelectItem key={p} value={p}>
              {p}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={deliverable} onValueChange={(value) => setDeliverable(value as Deliverable)}>
        <SelectTrigger className="w-36">
          <SelectValue placeholder="Set deliverable" />
        </SelectTrigger>
        <SelectContent>
          {deliverables.map((d) => (
            <SelectItem key={d} value={d}>
              {d}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={consent} onValueChange={(value) => setConsent(value as Consent)}>
        <SelectTrigger className="w-32">
          <SelectValue placeholder="Set consent" />
        </SelectTrigger>
        <SelectContent>
          {consentOptions.map((c) => (
            <SelectItem key={c} value={c}>
              {c}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button size="sm" onClick={handleApply} disabled={isPending} className="gap-2">
        <Check className="h-4 w-4" />
        Apply
      </Button>
      <Button size="sm" variant="ghost" onClick={onClose} className="h-8 w-8 p-0">
        <X className="h-4 w-4" />
      </Button>
    </div>
  )
}
