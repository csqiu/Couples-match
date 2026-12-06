'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';

type DeclineAction = (state: { error?: string }) => Promise<{ error?: string }>;

/**
 * Saying no to an invite (DECISIONS #154). Nothing changes for the couple you're in; the
 * invite stops working and the partner who sent it sees that you declined.
 */
export function DeclineForm({ action: serverAction, stayWith }: { action: DeclineAction; stayWith?: string | null }) {
  const [state, action, pending] = useActionState(serverAction, {});
  return (
    <form action={action} className="flex flex-col gap-2 border-t border-border pt-4">
      {state.error ? (
        <p className="text-sm text-danger" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? 'Declining…' : stayWith ? `Decline and Stay with ${stayWith}` : 'Decline Invite'}
      </Button>
      <p className="text-xs text-muted">
        {stayWith ? `Nothing changes in your couple with ${stayWith}. ` : ''}The invite stops working, and whoever sent
        it sees that you declined.
      </p>
    </form>
  );
}
