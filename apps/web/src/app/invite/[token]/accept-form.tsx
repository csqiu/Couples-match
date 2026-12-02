'use client';
import { useActionState } from 'react';
import { AttestationChecks } from '@/components/attestation-checks';
import { Button } from '@/components/ui/button';

type InviteAction = (state: { error?: string }, form: FormData) => Promise<{ error?: string }>;

/**
 * The applicant statements and the one button that joins the couple. Used on the invite
 * page (accept, or create the account and join) and inside the app (DECISIONS #146).
 */
export function AcceptForm({
  action: serverAction,
  statements,
  label = 'Accept and Join',
  pendingLabel = 'Joining…',
  note,
}: {
  action: InviteAction;
  statements: [string, string];
  label?: string;
  pendingLabel?: string;
  note?: string;
}) {
  const [state, action, pending] = useActionState(serverAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <AttestationChecks statements={statements} />
      {state.error ? <p className="text-sm text-danger" role="alert">{state.error}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? pendingLabel : label}</Button>
      {note ? <p className="text-xs text-muted">{note}</p> : null}
    </form>
  );
}
