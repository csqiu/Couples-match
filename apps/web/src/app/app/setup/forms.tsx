'use client';
import { Check, Copy } from 'lucide-react';
import { useActionState, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Label, Select } from '@/components/ui/field';
import { AttestationChecks } from '@/components/attestation-checks';
import { attestationStatements } from '@/lib/attestation';
import { invitePartner, revokeInvite, saveProfile, saveSettings, startCouple, type FormState } from './actions';
import { EMAIL_TIP_PARTNER } from '@/lib/email-tip';

export function Status({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p className="text-sm text-danger" role="alert">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p className="text-sm text-accent" role="status">
        {state.ok}
      </p>
    );
  return null;
}

export interface SpecialtyOption {
  code: string;
  name: string;
  group: string;
}

export function ProfileForm({
  displayName,
  specialty,
  specialties,
}: {
  displayName: string;
  specialty: string | null;
  specialties: SpecialtyOption[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfile, {});
  // Controlled, so the fields keep what was saved: React resets a form after its action runs.
  const [name, setName] = useState(displayName);
  const [spec, setSpec] = useState(specialty ?? '');
  const groups = [...new Set(specialties.map((s) => s.group))];
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Your name" htmlFor="display_name" hint="Shown to your partner.">
        <Input
          id="display_name"
          name="display_name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="given-name"
        />
      </Field>
      <Field label="Your specialty" htmlFor="specialty" hint="Decides which NRMP match you’re in.">
        <Select id="specialty" name="specialty" value={spec} onChange={(e) => setSpec(e.target.value)} required>
          <option value="" disabled>
            Choose…
          </option>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {specialties
                .filter((s) => s.group === g)
                .map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
      </Field>
      <div className="flex items-center gap-4 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}

export function StartCoupleForm({
  years,
  matchLabel,
  match,
}: {
  years: number[];
  matchLabel: string;
  match: { type: string; name: string } | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(startCouple, {});
  // Controlled, so the statement names the year picked.
  const [year, setYear] = useState(years[0]);
  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        You’ll be in <strong className="text-text">{matchLabel}</strong>. Your partner must be in the same match.
      </p>
      <Field label="Match year" htmlFor="match_year" hint="The March you’ll match.">
        <Select
          id="match_year"
          name="match_year"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="sm:max-w-48"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
      </Field>
      {match ? <AttestationChecks statements={attestationStatements(match.type, match.name, year)} /> : null}
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? 'Starting…' : 'Start Our Couple'}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}

/** Seconds until another email can go to the same address (the database allows one per 2 minutes). */
export const RESEND_AFTER_S = 120;

export function InviteForm({
  openInvite,
  declined = null,
}: {
  openInvite: { id: string; email: string; expires_at: string; created_at: string } | null;
  /** Shown while no invite is open: the invited person said no (DECISIONS #154). */
  declined?: { email: string; declined_at: string } | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(invitePartner, {});
  const [email, setEmail] = useState(openInvite?.email ?? '');
  const [copied, setCopied] = useState(false);
  // Counts down to the next resend to the same address.
  const [now, setNow] = useState(() => Date.now());
  const readyAt = openInvite ? new Date(openInvite.created_at).getTime() + RESEND_AFTER_S * 1000 : 0;
  const wait = Math.max(0, Math.ceil((readyAt - now) / 1000));
  useEffect(() => {
    if (!wait) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [wait]);
  const sameAddress = !!openInvite && email.trim().toLowerCase() === openInvite.email.toLowerCase();
  const blocked = sameAddress && wait > 0;
  return (
    <div className="flex flex-col gap-4">
      {openInvite ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
          <span>
            Invite sent to <strong>{openInvite.email}</strong> · works until{' '}
            {new Date(openInvite.expires_at).toLocaleDateString()}
          </span>
          <form action={revokeInvite.bind(null, openInvite.id)}>
            <Button variant="ghost" size="sm" type="submit">
              Cancel Invite
            </Button>
          </form>
        </div>
      ) : declined ? (
        <p className="rounded-2xl bg-warn-soft/85 px-4 py-3 text-sm" role="status">
          <strong>{declined.email}</strong> declined your invite on{' '}
          {new Date(declined.declined_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. You can
          invite them again or invite someone else.
        </p>
      ) : null}
      <form action={action} className="flex flex-col gap-1.5">
        <Label htmlFor="invite-email">
          {openInvite ? 'Send it again, or to another address' : 'Your partner’s email'}
        </Label>
        <div className="flex flex-col gap-3">
          <Input
            id="invite-email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="partner@gmail.com"
            aria-describedby="invite-email-hint invite-email-tip"
          />
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending || blocked}>
              {pending ? 'Sending…' : sameAddress ? 'Resend Invite' : 'Send Invite'}
            </Button>
            {blocked ? (
              <span className="text-[12.5px] text-muted" aria-live="polite">
                You can resend in {Math.floor(wait / 60)}:{String(wait % 60).padStart(2, '0')}
              </span>
            ) : null}
          </div>
        </div>
        <div className="mt-1 flex flex-col gap-1.5 text-[12.5px] text-muted">
          <p id="invite-email-hint">
            They join from the link in the email. Resending keeps earlier emails working; sending to a different address
            cancels them.
          </p>
          <p id="invite-email-tip">{EMAIL_TIP_PARTNER}</p>
        </div>
      </form>
      <Status state={state} />
      {state.inviteLink ? (
        // Local development only, when email isn't set up (see invitePartner).
        <div className="flex items-center gap-2">
          <Input readOnly value={state.inviteLink} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Copy invite link"
            onClick={async () => {
              await navigator.clipboard.writeText(state.inviteLink!);
              setCopied(true);
            }}
          >
            {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function SettingsForm({
  privacy,
  answerMode,
  bands,
}: {
  privacy: 'shared' | 'private_tiers';
  answerMode: 'together' | 'separately';
  bands: { togetherMi: number; commutableMi: number; drivableMi: number };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettings, {});
  // Controlled, so the form keeps what was saved: React resets a form after its action runs.
  const [values, setValues] = useState({ privacy, answerMode, ...bands });
  const set = (k: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));
  return (
    <form action={action} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-semibold">What your partner sees</legend>
        <Radio
          name="privacy"
          value="shared"
          checked={values.privacy === 'shared'}
          onChange={set('privacy')}
          title="Everything"
          body="You both see each other’s programs and tiers."
        />
        <Radio
          name="privacy"
          value="private_tiers"
          checked={values.privacy === 'private_tiers'}
          onChange={set('privacy')}
          title="Private tiers"
          body="Your tiers still shape the list, but your partner doesn’t see them."
        />
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-semibold">Answering “this or that”</legend>
        <Radio
          name="answerMode"
          value="together"
          checked={values.answerMode === 'together'}
          onChange={set('answerMode')}
          title="Together"
          body="You answer each question as a couple."
        />
        <Radio
          name="answerMode"
          value="separately"
          checked={values.answerMode === 'separately'}
          onChange={set('answerMode')}
          title="Separately"
          body="You each answer; disagreements go to a discussion queue."
        />
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-[13px] font-semibold">How far is “close”? (miles)</legend>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Together" htmlFor="togetherMi" hint="or same metro">
            <Input
              className="font-mono tabular-nums"
              id="togetherMi"
              name="togetherMi"
              type="number"
              min={1}
              inputMode="numeric"
              value={values.togetherMi}
              onChange={set('togetherMi')}
            />
          </Field>
          <Field label="Commutable" htmlFor="commutableMi">
            <Input
              className="font-mono tabular-nums"
              id="commutableMi"
              name="commutableMi"
              type="number"
              min={1}
              inputMode="numeric"
              value={values.commutableMi}
              onChange={set('commutableMi')}
            />
          </Field>
          <Field label="Drivable" htmlFor="drivableMi" hint="beyond = Apart">
            <Input
              className="font-mono tabular-nums"
              id="drivableMi"
              name="drivableMi"
              type="number"
              min={1}
              inputMode="numeric"
              value={values.drivableMi}
              onChange={set('drivableMi')}
            />
          </Field>
        </div>
      </fieldset>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save Settings'}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}

export function Radio({
  name,
  value,
  checked,
  onChange,
  title,
  body,
  required,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (e: { target: { value: string } }) => void;
  title: string;
  body?: string;
  required?: boolean;
}) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border border-border bg-glass-row p-3.5 pl-11 transition-colors duration-150 has-[:checked]:border-action has-[:checked]:bg-action-soft/80">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        required={required}
        className="absolute top-4 left-4 h-[18px] w-[18px] appearance-none rounded-full border-[1.5px] border-border bg-surface checked:border-action checked:shadow-[inset_0_0_0_5px_var(--action)]"
      />
      <span>
        <span className="block text-sm font-medium">{title}</span>
        {body ? <span className="block text-xs text-muted">{body}</span> : null}
      </span>
    </label>
  );
}
