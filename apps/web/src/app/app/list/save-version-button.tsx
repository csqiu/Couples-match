'use client';
import { Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';

/**
 * "Save as 3.2" at the top right of the final list: opens a small panel to name the version
 * and add a note (both optional), then saves it.
 */
export function SaveVersionButton({
  label,
  onSave,
}: {
  label: string;
  onSave: (name: string, note: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={root} className="relative">
      <Button aria-expanded={open} onClick={() => setOpen(!open)} data-testid="save-version">
        <Save className="h-4 w-4" aria-hidden /> {label}
      </Button>
      {open ? (
        <form
          className="absolute top-full right-0 z-40 mt-2 flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2 rounded-[20px] border border-border bg-surface p-4 shadow-glass"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const ok = await onSave(name, note);
            setBusy(false);
            if (ok) {
              setName('');
              setNote('');
              setOpen(false);
            }
          }}
        >
          <p className="small-title">Save this list as a version</p>
          <p className="text-xs text-muted">
            A saved version never changes. You can compare, print or restore it later.
          </p>
          <Input
            aria-label="Version name"
            autoFocus
            placeholder="Name (optional), e.g. Sunday talk"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
          />
          <Input
            aria-label="Version note"
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              <Save className="h-4 w-4" aria-hidden /> {busy ? 'Saving…' : label}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
