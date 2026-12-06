'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { triageFeedback } from './actions';

/** Mark a report seen or done (or new again), with a short note to self. */
export function FeedbackRowActions({
  id,
  status,
  note,
}: {
  id: string;
  status: 'new' | 'seen' | 'done';
  note: string | null;
}) {
  const [text, setText] = useState(note ?? '');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const set = async (s: 'new' | 'seen' | 'done') => {
    setBusy(true);
    const res = await triageFeedback(id, s, text);
    setBusy(false);
    if (res.error) toast({ message: res.error });
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        aria-label="Note"
        placeholder="Note (optional), e.g. fixed in #39"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="min-h-9 flex-1 text-sm"
      />
      {status !== 'seen' ? (
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void set('seen')}>
          Mark Seen
        </Button>
      ) : null}
      {status !== 'done' ? (
        <Button size="sm" disabled={busy} onClick={() => void set('done')}>
          Mark Done
        </Button>
      ) : null}
      {status !== 'new' ? (
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void set('new')}>
          Reopen
        </Button>
      ) : null}
    </div>
  );
}
