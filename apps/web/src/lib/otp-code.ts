/**
 * The 6-digit code from a sign-in email, as typed or pasted: spaces and dashes are
 * dropped. Returns null unless exactly 6 digits remain (DECISIONS #145, #149). Supabase's
 * code length is a project setting, `otp_length` in config.toml; it must stay 6.
 */
export const CODE_LENGTH = 6;

export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.replace(/[\s-]/g, '');
  return new RegExp(`^\\d{${CODE_LENGTH}}$`).test(code) ? code : null;
}
