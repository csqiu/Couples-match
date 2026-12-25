import { describe, expect, it } from 'vitest';
import { tx, type Db, type User } from './db';

/** A pending couple started by `a`, with an invite to `email`. */
async function invited(db: Db, a: User, email: string) {
  await db.as(a);
  const { id: coupleId } = await db.one<{ id: string }>(
    `insert into couples (partner_a, match_type, match_name, match_year) values ($1, 'main', 'Main Residency Match', 2027) returning id`,
    [a.id],
  );
  const inv = await db.one<{ invite_id: string; token: string }>('select invite_id, token from create_invite($1, $2)', [
    coupleId,
    email,
  ]);
  return { coupleId, ...inv };
}

/** What send-invite does once the email is accepted. */
async function emailed(db: Db, inviteId: string) {
  await db.asService();
  await db.query('select mark_invite_emailed($1)', [inviteId]);
}

describe('invite join (migration 21)', () => {
  it('invite_preview says whether the invited address has an account', () =>
    tx(async (db) => {
      const a = await db.createUser('maya@example.com', { name: 'Maya' });
      const { token, invite_id } = await invited(db, a, 'jordan@example.com');
      await emailed(db, invite_id);
      await db.as(null);
      expect(await db.one('select has_account from invite_preview($1)', [token])).toEqual({ has_account: false });
      await db.createUser('Jordan@Example.com');
      await db.as(null);
      expect(await db.one('select has_account from invite_preview($1)', [token])).toEqual({ has_account: true });
    }));

  it('invite_for_join is for the service role only', () =>
    tx(async (db) => {
      const a = await db.createUser('maya@example.com');
      const { token, invite_id } = await invited(db, a, 'jordan@example.com');
      for (const who of [null, a]) {
        await db.as(who);
        expect(await db.error('select * from invite_for_join($1)', [token])).toMatch(/permission denied/);
      }
      await emailed(db, invite_id);
      expect(await db.one('select * from invite_for_join($1)', [token])).toEqual({
        email: 'jordan@example.com',
        status: 'valid',
        has_account: false,
      });
      expect(await db.query('select * from invite_for_join($1)', ['not-a-token'])).toEqual([]);
      await db.as(a);
      await db.query('select revoke_invite($1)', [invite_id]);
      await db.asService();
      expect(await db.one('select status from invite_for_join($1)', [token])).toEqual({ status: 'invalid' });
    }));

  it('a link we never emailed can’t create an account, or say whether one exists (migration 27)', () =>
    tx(async (db) => {
      // The inviter calls create_invite directly, so they hold a link to someone else's address.
      const a = await db.createUser('maya@example.com');
      const { token, invite_id, coupleId } = await invited(db, a, 'jordan@example.com');
      await db.asService();
      expect(await db.one('select status from invite_for_join($1)', [token])).toEqual({ status: 'invalid' });
      // Same answer with and without an account.
      await db.as(a);
      const preview = () => db.one('select status, has_account from invite_preview($1)', [token]);
      expect(await preview()).toEqual({ status: 'valid', has_account: true });
      // They can't mark it as emailed themselves.
      expect(await db.error('select mark_invite_emailed($1)', [invite_id])).toMatch(/permission denied/);
      expect(await db.error('update invites set emailed_at = now() where id = $1', [invite_id])).toMatch(
        /permission denied/,
      );
      // Emailing a second invite to the same address doesn't open the first link.
      await db.asAdmin();
      await db.query("update invites set created_at = now() - interval '3 minutes' where id = $1", [invite_id]);
      await db.as(a);
      const sent = await db.one<{ invite_id: string; token: string }>(
        'select invite_id, token from create_invite($1, $2)',
        [coupleId, 'jordan@example.com'],
      );
      await emailed(db, sent.invite_id);
      expect(await db.one('select status from invite_for_join($1)', [token])).toEqual({ status: 'invalid' });
      expect(await db.one('select status from invite_for_join($1)', [sent.token])).toEqual({ status: 'valid' });
      // The real person signs in with a code, and the unemailed link still lets them accept.
      const b = await db.createUser('jordan@example.com', { specialty: 'pediatrics' });
      await db.as(b);
      expect(await preview()).toEqual({ status: 'valid', has_account: true });
      expect(await db.one('select accept_invite($1) as couple', [token])).toEqual({ couple: coupleId });
    }));

  it('shows a signed-in person the invites sent to their address, and they accept by id', () =>
    tx(async (db) => {
      const a = await db.createUser('maya@example.com', { name: 'Maya', specialty: 'internal-medicine' });
      const b = await db.createUser('jordan@example.com', { specialty: 'pediatrics' });
      const eve = await db.createUser('eve@example.com');
      const { coupleId, invite_id } = await invited(db, a, 'JORDAN@example.com');

      await db.as(eve);
      expect(await db.query('select * from my_pending_invites()')).toEqual([]);
      expect(await db.error('select accept_my_invite($1)', [invite_id])).toMatch(/invite_invalid/);
      await db.as(a);
      expect(await db.query('select * from my_pending_invites()')).toEqual([]);

      await db.as(b);
      const [mine] = await db.query('select invite_id, inviter_name, match_year from my_pending_invites()');
      expect(mine).toEqual({ invite_id, inviter_name: 'Maya', match_year: 2027 });
      expect(await db.one('select accept_my_invite($1) as couple', [invite_id])).toEqual({ couple: coupleId });
      expect(await db.one('select status, partner_b from couples where id = $1', [coupleId])).toEqual({
        status: 'active',
        partner_b: b.id,
      });
      expect(await db.query('select * from my_pending_invites()')).toEqual([]);
      expect(await db.error('select accept_my_invite($1)', [invite_id])).toMatch(/invite_invalid/);
    }));

  it('hides expired and revoked invites, and anonymous callers get nothing', () =>
    tx(async (db) => {
      const a = await db.createUser('maya@example.com');
      const b = await db.createUser('jordan@example.com');
      const { invite_id } = await invited(db, a, b.email);
      await db.asAdmin();
      await db.query("update invites set expires_at = now() - interval '1 minute' where id = $1", [invite_id]);
      await db.as(b);
      expect(await db.query('select * from my_pending_invites()')).toEqual([]);
      await db.as(null);
      expect(await db.error('select * from my_pending_invites()')).toMatch(/permission denied/);
      expect(await db.error('select accept_my_invite($1)', [invite_id])).toMatch(/permission denied/);
      expect(await db.error('select accept_invite_core($1)', [invite_id])).toMatch(/permission denied/);
      await db.as(b);
      expect(await db.error('select accept_invite_core($1)', [invite_id])).toMatch(/permission denied/);
    }));

  it('accept_invite by token still works and still requires the attestation', () =>
    tx(async (db) => {
      const a = await db.createUser('maya@example.com');
      const b = await db.createUser('jordan@example.com', { attest: false });
      const { token, coupleId } = await invited(db, a, b.email);
      await db.as(b);
      expect(await db.error('select accept_invite($1)', [token])).toMatch(/attestation/);
      await db.query("select record_attestation(2027, 'statement')");
      expect(await db.one('select accept_invite($1) as couple', [token])).toEqual({ couple: coupleId });
      await db.as(null);
      expect(await db.error('select accept_invite($1)', [token])).toMatch(/permission denied|not_signed_in/);
    }));
});
