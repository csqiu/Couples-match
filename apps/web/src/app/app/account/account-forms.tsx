'use client';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { deleteAccount, leaveCouple } from './actions';

export function LeaveCouple({ partnerName, purgeDays }: { partnerName: string | null; purgeDays: number }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  if (!confirming) {
    return (
      <Button variant="danger-soft" className="self-start" onClick={() => setConfirming(true)}>
        Leave This Couple
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-glass-border bg-warn-soft/85 p-4" role="alert">
      <p className="font-medium">Leave the couple?</p>
      <ul className="list-disc pl-5 text-muted">
        <li>{partnerName ? `You and ${partnerName}` : 'You'} will no longer be able to edit the shared list.</li>
        <li>
          Your own program list (ranks, tiers, notes, codes) stays with you and comes along to your next couple.
          Programs the couple added by hand don’t.
        </li>
        <li>
          The couple’s answers, final list and versions are deleted after {purgeDays} days. Download a PDF or CSV of the
          final list first if you want a copy.
        </li>
        <li>You can then start a new couple.</li>
      </ul>
      {error ? <p className="text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <Button
          disabled={busy}
          onClick={() =>
            start(async () => {
              const res = await leaveCouple();
              if (res.error) setError(res.error);
              else {
                setConfirming(false);
                router.push('/app/setup');
                router.refresh();
              }
            })
          }
        >
          {busy ? 'Leaving…' : 'Yes, Leave the Couple'}
        </Button>
        <Button variant="ghost" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function DeleteAccount({ inCouple }: { inCouple: boolean }) {
  const id = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await deleteAccount(text);
          if (res.error) setError(res.error);
          // A full page load on purpose: the account is gone, so drop every client-side cache.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          else window.location.assign('/?deleted=1');
        });
      }}
    >
      <p className="text-muted">
        This permanently deletes your profile, your rank list and your answers, right away. It can’t be undone.
        {inCouple ? ' Your couple ends, and your partner keeps their own list.' : ''}
      </p>
      <Field label="Type DELETE to confirm" htmlFor={`${id}-confirm`}>
        <Input
          id={`${id}-confirm`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          className="sm:max-w-60"
        />
      </Field>
      {error ? (
        <p className="text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="danger"
        className="self-start"
        disabled={busy || text.trim().toLowerCase() !== 'delete'}
      >
        {busy ? 'Deleting…' : 'Delete My Account'}
      </Button>
    </form>
  );
}
