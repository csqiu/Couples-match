import { describe, expect, it } from 'vitest';
import { DISTANCE_OPTIONS, distanceAnswers } from './distance-answer';

const couple = (a: number | null, b: number | null) => ({ distance_answer_a: a, distance_answer_b: b });

describe('distanceAnswers', () => {
  it('says that my partner answered, but not what, until I have too', () => {
    expect(distanceAnswers(couple(4, null), 'b')).toEqual({
      mine: null,
      partnerAnswered: true,
      partner: null,
      farApart: false,
    });
    expect(distanceAnswers(couple(4, 3), 'b')).toEqual({
      mine: 3,
      partnerAnswered: true,
      partner: 4,
      farApart: false,
    });
  });

  it('reads the right side for each partner', () => {
    expect(distanceAnswers(couple(1, 5), 'a')).toMatchObject({ mine: 1, partner: 5, farApart: true });
    expect(distanceAnswers(couple(1, 5), 'b')).toMatchObject({ mine: 5, partner: 1, farApart: true });
  });

  it('is waiting when only I have answered', () => {
    expect(distanceAnswers(couple(2, null), 'a')).toEqual({
      mine: 2,
      partnerAnswered: false,
      partner: null,
      farApart: false,
    });
  });

  it('offers levels 1 to 5, in order', () => {
    expect(DISTANCE_OPTIONS.map((o) => o.level)).toEqual([1, 2, 3, 4, 5]);
  });
});
