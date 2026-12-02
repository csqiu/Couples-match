/**
 * The one-time code from a sign-in email, as typed or pasted: spaces and dashes are
 * dropped. Supabase sends 6 digits by default and up to 10 if the project is set that way,
 * so any 6–10 digits are accepted. Returns null when it can't be a code (DECISIONS #145).
 */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.replace(/[\s-]/g, '');
  return /^\d{6,10}$/.test(code) ? code : null;
}
