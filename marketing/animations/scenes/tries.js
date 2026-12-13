// Scene "tries": more made-up results, one after another, on the same strip and list as
// "outcome". For each the ticks change and the ring jumps to the row they would match on.
// With rings, the scene ends with every one of those rows ringed at once.
// Parameters: tries ([{ label, can: [[...], [...]] }, ...]), last (the closing caption),
// rings (true = show all the matches together at the end), rows (as in "outcome").
(() => {
  const { put, p, E, lerp, penta, kit } = PW;

  PW.scene('tries', (world, params, { stage }) => {
    const TRIES = params.tries ?? [
      {
        label: 'A bad year for me',
        can: [
          [3, 4],
          [0, 1, 2],
        ],
      },
      {
        label: 'A bad year for you',
        can: [
          [0, 1],
          [2, 4],
        ],
      },
      { label: 'A bad year for both', can: [[4], [3, 4]] },
      { label: 'Both great, far apart', can: [[0], [0]] },
    ];
    const B = PW.reachBoard(stage, world, params.rows);
    const N = TRIES.length;
    const FIRST = 0.8;
    const EACH = params.each ?? 1.8;
    const LAST = FIRST + N * EACH;
    const length = LAST + 2.4;
    const hits = TRIES.map((T) => B.hit(T.can));
    const labels = TRIES.map((T) => kit.line(stage, T.label, 'font-size:54px;font-weight:700'));
    const last = kit.line(stage, params.last ?? 'Each one tests a different part.', 'font-size:50px;font-weight:700');
    const moments = { last: LAST };
    TRIES.forEach((_, k) => (moments[`try${k + 1}`] = FIRST + k * EACH));

    return {
      length,
      moments,
      frame: [440, 1720],
      title: { word: 'Then try another', sub: 'Make up a different result.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0, 0.35);
        const k = Math.max(0, Math.min(N - 1, Math.floor((lt - FIRST) / EACH)));
        const T = FIRST + k * EACH;
        const all = params.rings && lt >= LAST;
        B.draw({
          o: inn * out,
          can: TRIES[k].can,
          tick: () => (lt < FIRST ? 0 : p(lt, T, 0.25, E.outBack)),
          faded: lt < FIRST ? 0 : 1,
          gone: (i) => (all || lt < FIRST || B.ok(TRIES[k].can, B.ROWS[i]) ? 0 : p(lt, T + 0.1, 0.25)),
          cross: false,
          ring: (i) => (all ? hits.includes(i) : i === hits[k] && lt >= T + 0.4),
          badge: (i) => (all ? (hits.includes(i) ? 1 : 0) : i === hits[k] ? p(lt, T + 0.4, 0.25, E.outBack) : 0),
        });
        labels.forEach((el, j) => {
          const t0 = FIRST + j * EACH;
          const o = p(lt, t0, 0.25) * (1 - p(lt, t0 + EACH - 0.2, 0.2));
          put(el, 0, 1640 + lerp(20, 0, p(lt, t0, 0.3, E.out)), o * out);
        });
        put(last, 0, 1640 + lerp(20, 0, p(lt, LAST, 0.4, E.out)), p(lt, LAST, 0.4) * out);
      },
      sounds(cue) {
        TRIES.forEach((_, j) => {
          cue(FIRST + j * EACH, 'pop', penta(4 + (j % 5)), 0.22);
          cue(FIRST + j * EACH + 0.4, 'wood', 380 + (j % 4) * 30, 0.24);
        });
        [6, 8, 10].forEach((s, j) => cue(LAST + j * 0.05, 'note', penta(s), 0.3, { tau: 0.8 }));
      },
    };
  });
})();
