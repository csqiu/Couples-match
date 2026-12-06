import { describe, expect, it } from 'vitest';
import { activeCouple, tx } from './db';

const send = `insert into feedback (user_id, couple_id, kind, message, page, context) values ($1, $2, $3, $4, '/app/list', '{"viewport":"1280x800"}')`;

describe('Feedback (testing phase)', () => {
  it('members send it as themselves, for their own couple; only admins read and triage it', () =>
    tx(async (db) => {
      const { a, b, coupleId } = await activeCouple(db);
      await db.as(a);
      await db.query(send, [a.id, coupleId, 'bug', 'The drag snapped back']);
      // Not as someone else, and not for a couple you aren't in.
      expect(await db.error(send, [b.id, coupleId, 'bug', 'x'])).toMatch(/row-level security/);
      const eve = await db.createUser('eve@example.com');
      await db.as(eve);
      expect(await db.error(send, [eve.id, coupleId, 'idea', 'x'])).toMatch(/row-level security/);
      // Nobody but an admin reads it, including the sender.
      await db.as(a);
      expect(await db.query('select id from feedback')).toEqual([]);
      const admin = await db.createUser('admin@example.com', { admin: true });
      await db.as(admin);
      const rows = await db.query<{ id: string; kind: string; status: string }>(
        'select id, kind, status from feedback',
      );
      expect(rows.map((r) => [r.kind, r.status])).toEqual([['bug', 'new']]);
      await db.query(`update feedback set status = 'done', admin_note = 'fixed' where id = $1`, [rows[0].id]);
      expect(await db.one('select status from feedback where id = $1', [rows[0].id])).toEqual({ status: 'done' });
      // A member can't triage.
      await db.as(a);
      await db.query(`update feedback set status = 'new' where id = $1`, [rows[0].id]);
      await db.as(admin);
      expect(await db.one('select status from feedback where id = $1', [rows[0].id])).toEqual({ status: 'done' });
    }));

  it('signed-out visitors can send it anonymously, with an email if they like', () =>
    tx(async (db) => {
      await db.as(null);
      await db.query(
        `insert into feedback (kind, message, page, email) values ('bug', 'Landing page overlaps', '/', 'tester@example.com')`,
      );
      const someone = await db.createUser('x@example.com');
      await db.as(null);
      expect(
        await db.error(`insert into feedback (user_id, kind, message) values ($1, 'bug', 'x')`, [someone.id]),
      ).toMatch(/row-level security/);
      expect(await db.error(`insert into feedback (kind, message) values ('bug', '   ')`)).toMatch(/check constraint/);
    }));

  it('limits floods: 20 an hour per person', () =>
    tx(async (db) => {
      const { a, coupleId } = await activeCouple(db);
      await db.as(a);
      for (let i = 0; i < 20; i++) await db.query(send, [a.id, coupleId, 'other', `note ${i}`]);
      expect(await db.error(send, [a.id, coupleId, 'other', 'one too many'])).toMatch(/feedback_rate_limited/);
    }));
});
