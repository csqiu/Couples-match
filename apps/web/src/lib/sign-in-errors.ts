/**
 * Supabase allows one sign-in email per address per minute. Its refusal says how long to
 * wait ("…you can only request this after 42 seconds."). Returns that wait in seconds, or
 * null for any other refusal, such as the project's hourly email cap (DECISIONS #150).
 */
export function resendWaitSeconds(message: string | null | undefined): number | null {
  const m = message?.match(/after (\d+) seconds?/i);
  return m ? Number(m[1]) : null;
}

/** The message for a refused sign-in email, in plain words. */
export function emailRefusedMessage(message: string | null | undefined, email: string): string {
  const wait = resendWaitSeconds(message);
  if (wait !== null) {
    return `We just sent an email to ${email}. You can ask for another in ${wait} second${wait === 1 ? '' : 's'}.`;
  }
  return 'We’ve sent a lot of sign-in emails in the last hour. Try again in a few minutes.';
}
