import { describe, expect, it } from 'vitest';
import { leavingNotice, stayWith } from './invite-leaving';

describe('leavingNotice', () => {
  it('nothing to leave: no couple, an ended one, or another year', () => {
    expect(leavingNotice(null, null, 2027)).toBeNull();
    expect(leavingNotice({ status: 'dissolved', match_year: 2027 }, null, 2027)).toBeNull();
    expect(leavingNotice({ status: 'active', match_year: 2028 }, 'Sam', 2027)).toBeNull();
  });
  it('a couple with a partner: names them on the button', () => {
    const n = leavingNotice({ status: 'active', match_year: 2027 }, 'Sam', 2027)!;
    expect(n.label).toBe('Leave Sam and Join');
    expect(n.text).toContain('ends that couple for both of you');
  });
  it('a couple still waiting for a partner closes quietly', () => {
    expect(leavingNotice({ status: 'pending', match_year: 2027 }, null, 2027)!.text).toContain(
      'still waiting for a partner',
    );
  });
});

describe('stayWith', () => {
  it('names the partner only while linked', () => {
    expect(stayWith({ status: 'active' }, 'Jordan')).toBe('Jordan');
    expect(stayWith({ status: 'active' }, null)).toBe('Your Partner');
    expect(stayWith({ status: 'pending' }, null)).toBeNull();
    expect(stayWith(null, null)).toBeNull();
  });
});
