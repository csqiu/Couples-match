import { describe, expect, it } from 'vitest';
import { cyclePairs, dropSummary, planCycle } from './cycle-order';

const links = [
  { from: 'a', to: 'b' },
  { from: 'b', to: 'c' },
  { from: 'c', to: 'a' },
];

describe('ordering a circle', () => {
  it('lists each pair once, in the circle’s order', () => {
    expect(cyclePairs(links)).toEqual(['a', 'b', 'c']);
  });
  it('any order drops at least one link, and exactly those it goes against', () => {
    expect(planCycle(links, ['a', 'b', 'c']).drop).toEqual([{ from: 'c', to: 'a' }]);
    expect(planCycle(links, ['c', 'a', 'b']).drop).toEqual([{ from: 'b', to: 'c' }]);
    const reversed = planCycle(links, ['c', 'b', 'a']);
    expect(reversed.drop).toHaveLength(2);
    expect(reversed.keep).toEqual([{ from: 'c', to: 'a' }]);
  });
  it('says in one line what an order sets aside', () => {
    expect(dropSummary(['Your answer'])).toBe('This order sets aside 1 of your choices.');
    expect(dropSummary(['Rule', 'Rule'])).toBe('This order sets aside 2 rules.');
    expect(dropSummary(['You moved it', 'Your answer + Rule', 'Rule'])).toBe(
      'This order sets aside 2 of your choices and 1 rule.',
    );
    expect(dropSummary([])).toBe('');
  });
});
