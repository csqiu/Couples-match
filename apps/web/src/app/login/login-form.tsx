'use client';
import { MailCheck } from 'lucide-react';
import { useActionState, useEffect, useRef, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { EMAIL_TIP_SELF } from '@/lib/email-tip';
import { normalizeCode } from '@/lib/otp-code';
import { rememberEmail, rememberedEmail } from '@/lib/remember-email';
import { browserClient } from '@/lib/supabase/client';
import { devSignIn, sendMagicLink, verifyCode, type CodeState, type LoginState } from './actions';

/** The code from the email: works where mail scanners use up the link first (DECISIONS #145). */
function CodeForm({ email, next }: { email: string; next: string }) {
  const [state, action, pending] = useActionState<CodeState, FormData>(verifyCode, {});
  // Sign in as soon as a full code is typed, pasted or filled in from Mail (DECISIONS #151).
  // Only when the code changes, so a wrong code isn't sent again by itself.
  const lastSent = useRef<string | null>(null);
  const onInput = (e: FormEvent<HTMLInputElement>) => {
    const code = normalizeCode(e.currentTarget.value);
    if (!code || code === lastSent.current || pending) return;
    lastSent.current = code;
    e.currentTarget.form?.requestSubmit();
  };
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <Field label="6-digit code from the email" htmlFor="code">
        <Input
          id="code"
          name="code"
          autoFocus
          onInput={onInput}
          defaultValue={state.code}
          key={state.code ?? ''}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={9}
          minLength={6}
          required
          placeholder="123456"
          className="font-mono text-lg tracking-[0.2em]"
        />
      </Field>
      {state.error ? (
        <p className="text-sm text-danger" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign In with Code'}
      </Button>
    </form>
  );
}

/**
 * While "Check your email" is showing: if the person opens the link in another tab of this
 * browser, that tab signs in and shares its session cookie with this one. Notice, and move
 * on here too (DECISIONS #151). Reading the session is local, so checking every few seconds
 * costs nothing.
 */
function useSignedInElsewhere(active: boolean, next: string) {
  useEffect(() => {
    if (!active) return;
    let done = false;
    const check = async () => {
      if (done) return;
      try {
        const { data } = await browserClient().auth.getSession();
        if (data.session && !done) {
          done = true;
          window.location.assign(next);
        }
      } catch {
        // Try again on the next tick.
      }
    };
    const timer = window.setInterval(check, 3000);
    const onShow = () => void check();
    window.addEventListener('focus', onShow);
    document.addEventListener('visibilitychange', onShow);
    return () => {
      done = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onShow);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [active, next]);
}

export function LoginForm({ next, email, devLogin }: { next: string; email?: string; devLogin: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, {});
  const [devState, devAction, devPending] = useActionState<LoginState, FormData>(devSignIn, {});
  const emailInput = useRef<HTMLInputElement>(null);
  useSignedInElsewhere(!!state.sent, next);

  // Fill in the address last used on this device, unless the page gave one (an invite).
  useEffect(() => {
    const input = emailInput.current;
    if (email || !input || input.value) return;
    const remembered = rememberedEmail();
    if (remembered) input.value = remembered;
  }, [email]);
  useEffect(() => {
    if (state.sent) rememberEmail(state.sent);
  }, [state.sent]);

  if (state.sent) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-3 pt-2 text-center" role="status">
          <MailCheck className="h-9 w-9 text-partner-2" aria-hidden />
          <p className="card-title">Check your email</p>
          <p className="text-sm text-muted">
            We sent a 6-digit code to <strong className="text-text">{state.sent}</strong>. Type it here, or tap the link
            in the same email.
          </p>
        </div>
        <CodeForm email={state.sent} next={next} />
        <div className="flex flex-col gap-1 text-xs text-muted">
          <p>Not there after a minute? Check spam or junk. Hospital and school email can take a few minutes.</p>
          {/* One field, `intent`: a control named "reset" would hide the form's own reset(), which React calls. */}
          <form action={action} className="flex flex-wrap gap-x-4 gap-y-1">
            <input type="hidden" name="email" value={state.sent} />
            <input type="hidden" name="next" value={next} />
            <button
              type="submit"
              name="intent"
              value="resend"
              disabled={pending}
              className="underline underline-offset-2 disabled:opacity-50"
            >
              {pending ? 'Sending…' : 'Send a new email'}
            </button>
            <button
              type="submit"
              name="intent"
              value="change-email"
              formNoValidate
              disabled={pending}
              className="underline underline-offset-2 disabled:opacity-50"
            >
              Use a different email
            </button>
          </form>
          {state.error ? (
            <p className="text-danger" role="alert">
              {state.error}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" htmlFor="email" hint={EMAIL_TIP_SELF}>
          <Input
            ref={emailInput}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={email}
            placeholder="you@gmail.com"
            aria-describedby="email-hint"
          />
        </Field>
        {state.error ? (
          <p className="text-sm text-danger" role="alert">
            {state.error}
          </p>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? 'Sending…' : 'Email Me a Sign-In Code'}
        </Button>
      </form>

      {devLogin ? (
        <form
          action={devAction}
          className="flex flex-col gap-3 rounded-2xl border border-dashed border-border p-4"
          data-testid="dev-login"
        >
          <p className="text-xs font-medium text-warn">Development sign-in (disabled in production)</p>
          <input type="hidden" name="next" value={next} />
          <Input name="email" type="email" placeholder="test user email" aria-label="Test user email" required />
          <Input name="password" type="password" placeholder="password" aria-label="Test user password" required />
          {devState.error ? (
            <p className="text-sm text-danger" role="alert">
              {devState.error}
            </p>
          ) : null}
          <Button type="submit" variant="secondary" disabled={devPending}>
            Sign In with Password
          </Button>
        </form>
      ) : null}
    </div>
  );
}
