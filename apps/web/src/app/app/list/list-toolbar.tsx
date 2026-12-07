'use client';
import { Crosshair, Download, FlaskConical, History, ListFilter, Map as MapIcon, Printer } from 'lucide-react';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { SaveVersionButton } from './save-version-button';

/** The final list's heading, "Save as X.Y", and the row of tools under it. */
export function ListToolbar({
  nextVersion,
  onSave,
  batchOpen,
  onToggleBatch,
  tryingOutcome,
  onToggleOutcome,
  onCsv,
}: {
  /** The number saving now would give, e.g. "3.2". */
  nextVersion: string | null;
  onSave: (name: string, note: string) => Promise<boolean>;
  batchOpen: boolean;
  onToggleBatch: () => void;
  tryingOutcome: boolean;
  onToggleOutcome: () => void;
  onCsv: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Final list</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Your couple’s rank list, in order. Drag a row to move it — if a rule you set blocks the move, we’ll say why.
            Pairs not on the list are in “Not on your list”: drag one in, or add it. Enter it into R3 exactly as shown.
          </p>
        </div>
        <SaveVersionButton label={nextVersion ? `Save as ${nextVersion}` : 'Save Version'} onSave={onSave} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" aria-pressed={batchOpen} onClick={onToggleBatch} data-testid="batch-toggle">
          <ListFilter className="h-4 w-4" aria-hidden /> Filter and Edit
        </Button>
        <Button variant="secondary" aria-pressed={tryingOutcome} onClick={onToggleOutcome}>
          <FlaskConical className="h-4 w-4" aria-hidden /> Try an Outcome
        </Button>
        <Link href="/app/compare?mode=specific" className={buttonVariants({ variant: 'secondary' })}>
          <Crosshair className="h-4 w-4" aria-hidden /> Make a Specific Comparison
        </Link>
        <Link href="/app/map" className={buttonVariants({ variant: 'secondary' })}>
          <MapIcon className="h-4 w-4" aria-hidden /> Map
        </Link>
        <Link href="/app/versions" className={buttonVariants({ variant: 'secondary' })}>
          <History className="h-4 w-4" aria-hidden /> Versions
        </Link>
        <Button variant="secondary" onClick={onCsv}>
          <Download className="h-4 w-4" aria-hidden /> CSV
        </Button>
        <Link href="/print/list" className={buttonVariants({ variant: 'secondary' })}>
          <Printer className="h-4 w-4" aria-hidden /> Print / PDF
        </Link>
      </div>
    </div>
  );
}
