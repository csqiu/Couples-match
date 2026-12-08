import { describe, expect, it } from 'vitest';
import { analyze } from './analysis';

import { A, B, couple, names } from './test-fixtures';

const opts = (me = A, answerMode: 'together' | 'separately' = 'together') => ({ me, names, answerMode });

describe('analyze', () => {
  it('waits for the partner’s list before asking anything', () => {
    const r = analyze(couple({ bList: [] }), opts());
    expect(r.hasBothLists).toBe(false);
    expect(r.question).toBeNull();
  });

  it('opens with a calibration question about two real pairs', () => {
    const r = analyze(couple({ settings: { tierAPriority: 'case_by_case' } }), opts());
    expect(r.question?.kind).toBe('calibration');
    const { left, right } = r.question!;
    expect(left.id).not.toBe(right.id);
    for (const pair of [left, right]) {
      expect(pair.sides[0]?.name).toMatch(/Internal Medicine/);
      expect(pair.sides[1]?.name).toMatch(/Pediatrics/);
      expect(pair.bandLabel).toBeTruthy();
    }
    expect(r.confidence).toBeGreaterThanOrEqual(0);
    expect(r.confidence).toBeLessThanOrEqual(1);
  });

  it('says so when nothing is left to ask: no question, and the list is done', () => {
    // One program each: the rules order every row.
    const r = analyze(
      couple({ aList: [['seed-mgh-internal-medicine', 'A']], bList: [['seed-bch-pediatrics', 'A']] }),
      opts(),
    );
    expect(r.hasBothLists).toBe(true);
    expect(r.question).toBeNull();
    expect(r.confidence).toBe(1);
    expect(r.done).toBe(true);
    expect(r.answered).toBe(0);
  });

  it('opens with easy comparisons: the first questions never set the partners at odds', () => {
    const data = couple({ settings: { tierAPriority: 'case_by_case' } });
    for (let i = 0; i < 4; i++) {
      const q = analyze(data, opts()).question!;
      expect(q.atOdds).toBe(false);
      data.comparisons.push({
        id: `e${i}`,
        pair_left: q.left.id,
        pair_right: q.right.id,
        winner: 'left',
        answered_by: A,
        both_agreed: true,
        locked: false,
        seq: i + 1,
      });
    }
  });

  it('checks the Tier A rule after calibration, and one answer against it turns it off for that partner', () => {
    const data = couple({ settings: { tierAPriority: 'case_by_case' } });
    let seq = 0;
    const answer = (q: { left: { id: string }; right: { id: string } }, winner: 'left' | 'right') =>
      data.comparisons.push({
        id: `t${seq}`,
        pair_left: q.left.id,
        pair_right: q.right.id,
        winner,
        answered_by: A,
        both_agreed: true,
        locked: false,
        seq: ++seq,
      });
    let r = analyze(data, opts());
    expect(r.tierA).toEqual(['untested', 'untested']);
    // Answer until a probe comes up (it follows the calibration questions).
    for (let i = 0; i < 8 && r.question?.kind !== 'probe'; i++) {
      answer(r.question!, 'left');
      r = analyze(data, opts());
    }
    expect(r.question?.kind).toBe('probe');
    const k = r.question!.probePartner!;
    // The left pair is the one the list has higher: the Tier A pair. Pick the other.
    answer(r.question!, 'right');
    r = analyze(data, opts());
    expect(r.tierA[k]).toBe('dropped');
    expect(r.conflicts).toHaveLength(0);
  });

  it('never asks who gets Tier A priority: clashing tier rules are left to this or that', () => {
    const r = analyze(couple(), opts());
    expect(r.conflicts).toHaveLength(0);
    expect(r.question).not.toBeNull();
  });

  it('separate answering: I get my partner’s pending question, and different answers become a disagreement', () => {
    const data = couple({ settings: { tierAPriority: 'case_by_case', answerMode: 'separately' } });
    const first = analyze(data, opts(A, 'separately')).question!;
    data.comparisons.push({
      id: 'x1',
      pair_left: first.left.id,
      pair_right: first.right.id,
      winner: 'left',
      answered_by: A,
      both_agreed: false,
      locked: false,
      seq: 1,
    });

    const forSam = analyze(data, opts(B, 'separately')).question!;
    expect(forSam.kind).toBe('partner');
    expect([forSam.left.id, forSam.right.id]).toEqual([first.left.id, first.right.id]);
    expect(forSam.partnerAnswer).toBe('left');

    data.comparisons.push({
      id: 'x2',
      pair_left: first.left.id,
      pair_right: first.right.id,
      winner: 'right',
      answered_by: B,
      both_agreed: false,
      locked: false,
      seq: 2,
    });
    const r = analyze(data, opts(B, 'separately'));
    const d = r.conflicts.find((c) => c.kind === 'disagreement')!;
    expect(d.answers).toEqual(
      expect.arrayContaining([
        { by: 'partner', winner: 'left' },
        { by: 'me', winner: 'right' },
      ]),
    );
    expect(r.question?.kind).not.toBe('partner');
  });

  it('explains a cycle as readable links that can be broken', () => {
    const data = couple({
      aList: [
        ['seed-mgh-internal-medicine', 'B'],
        ['seed-bidmc-internal-medicine', 'B'],
        ['seed-bwh-internal-medicine', 'B'],
      ],
      bList: [
        ['seed-bch-pediatrics', 'B'],
        ['seed-bmc-pediatrics', 'B'],
      ],
    });
    const p = (a: string, b: string) => `seed-${a}-internal-medicine|seed-${b}-pediatrics`;
    // mgh|bmc > bidmc|bch > bwh|... form a loop with a pin back.
    data.pins = [
      {
        id: 'p1',
        higher_pair: p('mgh', 'bmc'),
        lower_pair: p('bidmc', 'bch'),
        source: 'manual_drag',
        comparison_id: null,
      },
      {
        id: 'p2',
        higher_pair: p('bidmc', 'bch'),
        lower_pair: p('mgh', 'bmc'),
        source: 'manual_drag',
        comparison_id: null,
      },
    ];
    const cycle = analyze(data, opts()).conflicts.find((c) => c.kind === 'cycle')!;
    expect(cycle.links).toHaveLength(2);
    for (const l of cycle.links!) expect(l.text).toMatch(/is over .* because you dragged it there/);
  });

  it('come back to this later: a deferred question waits until nothing else is left, then returns', () => {
    const base = { tierAPriority: 'case_by_case' as const };
    const first = analyze(couple({ settings: base }), opts()).question!;
    const key = [first.left.id, first.right.id].sort().join('#');
    const later = analyze(couple({ settings: { ...base, deferredQuestions: [key] } }), opts());
    expect(later.deferred).toBe(1);
    const next = later.question!;
    expect([next.left.id, next.right.id].sort().join('#')).not.toBe(key);
  });

  it('flagged questions are listed with where they stand, and the question shows its flag', () => {
    const base = { tierAPriority: 'case_by_case' as const };
    const q = analyze(couple({ settings: base }), opts()).question!;
    const key = [q.left.id, q.right.id].sort().join('#');
    const r = analyze(couple({ settings: { ...base, flaggedQuestions: [key] } }), opts());
    expect(r.flagged).toHaveLength(1);
    expect(r.flagged[0].answer).toBeNull();
    expect(r.question?.flagged).toBe(true);
  });

  it('lists links set aside by an exception, with what they were, and nothing else', () => {
    const data = couple();
    const first = analyze(data, opts());
    expect(first.setAside).toEqual([]);
    // MGH IM is Alex's Tier A, so MGH + BCH is above JHH + BCH by the Tier A rule (or dominance).
    const hi = 'seed-mgh-internal-medicine|seed-bch-pediatrics';
    const lo = 'seed-jhh-internal-medicine|seed-bch-pediatrics';
    data.exceptions = [
      { higher_pair: hi, lower_pair: lo },
      { higher_pair: 'gone|pair', lower_pair: lo },
    ];
    const aside = analyze(data, opts()).setAside;
    expect(aside).toHaveLength(1);
    expect(aside[0]).toMatchObject({ higher: hi, lower: lo });
    expect(aside[0].higherPair?.sides[0]?.short).toBe('MGH IM');
    expect(aside[0].source.label).toMatch(/Rule|Tier A/);
  });
});
