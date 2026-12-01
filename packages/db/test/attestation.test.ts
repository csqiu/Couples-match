import { describe, expect, it } from 'vitest';
import { tx } from './db';

const START = `insert into couples (partner_a, match_type, match_name, match_year) values ($1, 'main', 'Main Residency Match', $2) returning id`;

describe('Applicant statement (migration 18)', () => {
  it('is required to start a couple, for that match year', () =>
    tx(async (db) => {
      const a = await db.createUser('starter@attest.test', { specialty: 'internal-medicine', attest: false });
      await db.as(a);
      expect(await db.error(START, [a.id, 2027])).toMatch(/attestation_required/);

      await db.one('select record_attestation($1, $2)', [2027, '  I am applying to the 2027 match.  ']);
      expect(await db.error(START, [a.id, 2028])).toMatch(/attestation_required/); // a different year
      await db.one(START, [a.id, 2027]);

      // What was recorded: their own row, trimmed, stamped by the database.
      const rows = await db.query<{ user_id: string; match_year: number; statement: string }>(
        'select user_id, match_year, statement from attestations',
      );
      expect(rows).toEqual([{ user_id: a.id, match_year: 2027, statement: 'I am applying to the 2027 match.' }]);
    }));

  it('is required to accept an invite', () =>
    tx(async (db) => {
      const a = await db.createUser('a@attest.test', { specialty: 'internal-medicine' });
      const b = await db.createUser('b@attest.test', { specialty: 'pediatrics', attest: false });
      await db.as(a);
      const { id: coupleId } = await db.one<{ id: string }>(START, [a.id, 2027]);
      const { token } = await db.one<{ token: string }>('select token from create_invite($1, $2)', [coupleId, b.email]);

      await db.as(b);
      expect(await db.error('select accept_invite($1)', [token])).toMatch(/attestation_required/);
      await db.one('select record_attestation($1, $2)', [2027, 'I am applying to the 2027 match.']);
      await db.one('select accept_invite($1)', [token]);
      expect(await db.one('select partner_b from couples where id = $1', [coupleId])).toEqual({ partner_b: b.id });
    }));

  it("can only be written through record_attestation, and you only read your own", () =>
    tx(async (db) => {
      const a = await db.createUser('one@attest.test');
      const b = await db.createUser('two@attest.test');
      await db.as(a);
      expect(await db.error(`insert into attestations (user_id, match_year, statement) values ($1, 2027, 'x')`, [a.id])).toMatch(
        /permission denied/,
      );
      expect(await db.error('update attestations set statement = $1', ['changed'])).toMatch(/permission denied/);
      const mine = await db.query<{ user_id: string }>('select distinct user_id from attestations');
      expect(mine).toEqual([{ user_id: a.id }]);
      expect(mine.some((r) => r.user_id === b.id)).toBe(false);

      await db.as(null);
      expect(await db.error('select record_attestation(2027, $1)', ['x'])).toMatch(/permission denied/);
    }));
});
