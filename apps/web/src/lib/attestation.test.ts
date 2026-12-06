import { describe, expect, it } from 'vitest';
import { attestationFromForm, attestationStatements } from './attestation';

describe('applicant statement', () => {
  it('names the year and the match', () => {
    expect(attestationStatements('main', 'Main Residency Match', 2027)[0]).toContain(
      '2027 NRMP Main Residency Match as part of a couple',
    );
    expect(attestationStatements('sms_fellowship', 'Medicine and Pediatric Specialties', 2028)[0]).toContain(
      '2028 NRMP Medicine and Pediatric Specialties Match',
    );
  });

  it('needs both boxes ticked', () => {
    const s = attestationStatements('main', 'Main Residency Match', 2027);
    const form = new FormData();
    form.set('attest_1', 'on');
    expect(attestationFromForm(form, s)).toBeNull();
    form.set('attest_2', 'on');
    expect(attestationFromForm(form, s)).toBe(`${s[0]}\n${s[1]}`);
  });
});
