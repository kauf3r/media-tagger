'use client'

import { useEffect, useState, useTransition } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { updateAsset, type LibraryResult, type Deliverable, type Consent } from '@/app/actions/library'

type Asset = LibraryResult['assets'][0]

interface AssetDetailDrawerProps {
  asset: Asset | null
  projects: string[]
  isOpen: boolean
  onClose: () => void
  onUpdate: () => void
}

const deliverables: Deliverable[] = ['b_roll', 'hero', 'mapping', 'social', 'other']
const consentOptions: Consent[] = ['ok', 'restricted', 'unknown']

function formatCapturedAt(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

/**
 * Single-asset detail view. Minimal: shows the read-only system metadata
 * (device, capture time, GPS, tags) and lets the user edit the operational
 * fields (deliverable/consent/notes) via updateAsset.
 */
export function AssetDetailDrawer({ asset, isOpen, onClose, onUpdate }: AssetDetailDrawerProps) {
  const [notes, setNotes] = useState('')
  const [deliverable, setDeliverable] = useState<Deliverable | undefined>(undefined)
  const [consent, setConsent] = useState<Consent | undefined>(undefined)
  const [isPending, startTransition] = useTransition()
  const { toast } = useToast()

  useEffect(() => {
    if (asset) {
      setNotes(asset.notes ?? '')
      setDeliverable(asset.deliverable ?? undefined)
      setConsent(asset.consent ?? undefined)
    }
  }, [asset])

  if (!asset) return null

  const handleSave = () => {
    startTransition(async () => {
      const formData = new FormData()
      formData.append('id', asset.id)
      formData.append(
        'data',
        JSON.stringify({
          notes: notes || null,
          deliverable: deliverable ?? null,
          consent: consent ?? null,
        })
      )

      const result = await updateAsset(formData)
      if (result.success) {
        toast({ title: 'Asset updated', description: asset.filename })
        onUpdate()
        onClose()
      } else {
        toast({
          title: 'Update failed',
          description: result.error || 'Failed to update asset',
          variant: 'destructive',
        })
      }
    })
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{asset.filename}</DialogTitle>
          <DialogDescription>
            {asset.project} · {asset.deviceFamily}
            {asset.capturedAt ? ` · ${formatCapturedAt(new Date(asset.capturedAt))}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {asset.hasGps && <Badge variant="secondary">GPS</Badge>}
            {asset.keeper && <Badge variant="secondary">Keeper</Badge>}
            {asset.featured && <Badge variant="secondary">Featured</Badge>}
            {asset.tags.map((tag) => (
              <Badge key={tag.id} variant="outline">
                {tag.name}
              </Badge>
            ))}
          </div>

          <div className="space-y-2">
            <Label>Deliverable</Label>
            <Select value={deliverable} onValueChange={(value) => setDeliverable(value as Deliverable)}>
              <SelectTrigger>
                <SelectValue placeholder="Unset" />
              </SelectTrigger>
              <SelectContent>
                {deliverables.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Consent</Label>
            <Select value={consent} onValueChange={(value) => setConsent(value as Consent)}>
              <SelectTrigger>
                <SelectValue placeholder="Unset" />
              </SelectTrigger>
              <SelectContent>
                {consentOptions.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
