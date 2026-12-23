import { describe, expect, it } from 'vitest';
import { activeCouple, tx, type Db } from './db';

const answers = async (db: Db, coupleId: string) => {
  await db.asAdmin();
  return db.one('select distance_answer_a as a, distance_answer_b as b from couples where id = $1', [coupleId]);
};

describe('distance answers (DECISIONS #177)', () => {
  it('each partner saves only their own, and can change it', () =>
    tx(async (db) => {
      const { a, b, coupleId } = await activeCouple(db);
      expect(await answers(db, coupleId)).toEqual({ a: null, b: null });
      await db.as(a);
      await db.query('select answer_distance($1, 4)', [coupleId]);
      expect(await answers(db, coupleId)).toEqual({ a: 4, b: null });
      await db.as(b);
      await db.query('select answer_distance($1, 2)', [coupleId]);
      await db.query('select answer_distance($1, 3)', [coupleId]);
      expect(await answers(db, coupleId)).toEqual({ a: 4, b: 3 });
    }));

  it('nobody can write the columns directly', () =>
    tx(async (db) => {
      const { a, coupleId } = await activeCouple(db);
      await db.as(a);
      for (const col of ['distance_answer_a', 'distance_answer_b'])
        expect(await db.error(`update couples set ${col} = 5 where id = $1`, [coupleId])).toMatch(/permission denied/);
    }));

  it('a new couple starts with no answers, whatever the insert says', () =>
    tx(async (db) => {
      const a = await db.createUser('solo@example.com', { specialty: 'internal-medicine' });
      await db.as(a);
      const { id } = await db.one<{ id: string }>(
        `insert into couples (partner_a, match_type, match_name, match_year, distance_answer_a, distance_answer_b)
         values ($1, 'main', 'Main Residency Match', 2027, 5, 5) returning id`,
        [a.id],
      );
      expect(await answers(db, id)).toEqual({ a: null, b: null });
      // The first partner can answer while the invite is still open.
      await db.as(a);
      await db.query('select answer_distance($1, 1)', [id]);
      expect(await answers(db, id)).toEqual({ a: 1, b: null });
    }));

  it('refuses strangers, signed-out visitors, other levels and a couple that ended', () =>
    tx(async (db) => {
      const { a, coupleId } = await activeCouple(db);
      const stranger = await db.createUser('stranger@example.com');
      await db.as(stranger);
      expect(await db.error('select answer_distance($1, 3)', [coupleId])).toContain('not_allowed');
      await db.as(null);
      expect(await db.error('select answer_distance($1, 3)', [coupleId])).toMatch(/permission denied/);
      await db.as(a);
      for (const level of [0, 6, null])
        expect(await db.error('select answer_distance($1, $2)', [coupleId, level])).toContain('invalid_level');
      await db.query('select leave_couple($1)', [coupleId]);
      expect(await db.error('select answer_distance($1, 3)', [coupleId])).toContain('not_allowed');
    }));

  it('saving settings leaves the answers alone', () =>
    tx(async (db) => {
      const { a, coupleId } = await activeCouple(db);
      await db.as(a);
      await db.query('select answer_distance($1, 4)', [coupleId]);
      await db.query(`update couples set settings = '{"privacy":"private_tiers"}' where id = $1`, [coupleId]);
      expect(await answers(db, coupleId)).toEqual({ a: 4, b: null });
    }));
});
