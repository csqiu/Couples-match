import { BRAND } from '@/brand';

/** "Main Residency Match", or e.g. "Medicine and Pediatric Specialties Match". */
export function matchPhrase(matchType: string, matchName: string): string {
  if (matchType === 'main') return 'Main Residency Match';
  return /match$/i.test(matchName) ? matchName : `${matchName} Match`;
}

/**
 * The two statements a person ticks before starting or joining a couple. The exact text
 * they saw is saved with their agreement (migration 18), so change the wording here only.
 */
export function attestationStatements(matchType: string, matchName: string, year: number): [string, string] {
  return [
    `I’m applying to the ${year} NRMP ${matchPhrase(matchType, matchName)} as part of a couple, and I’ll use ${BRAND.name} only to plan my own rank list.`,
    `I understand ${BRAND.name} isn’t affiliated with the NRMP, and that I must enter and certify my list in R3 myself.`,
  ];
}

/** Both boxes ticked? Returns the text to record, or null. */
export function attestationFromForm(form: FormData, statements: [string, string]): string | null {
  if (form.get('attest_1') !== 'on' || form.get('attest_2') !== 'on') return null;
  return statements.join('\n');
}

export const ATTESTATION_MISSING = 'Tick both statements to continue.';
