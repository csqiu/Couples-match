// Scene "run": the match is run on lists A and B for a few made-up outcomes. Rows out of
// reach dim, and the first row left on each list is marked: the same pair on both.
// Parameters: outcomes ([[programs partner 1 can get], [programs partner 2 can get]], ...,
// counted from 0), same (the closing line).
(() => {
  const { put, p, E, lerp, win, penta, kit } = PW;

  PW.scene('run', (world, params, { stage }) => {
    const OUTCOMES = params.outcomes ?? [
      [
        [1, 2],
        [0, 2],
      ],
      [
        [0, 2],
        [1, 2],
      ],
      [[2], [0, 1, 2]],
    ];
    const START = 0.5;
    const EACH = 1.7;
    const length = START + OUTCOMES.length * EACH + 0.6;
    const L = PW.twoLists(stage, world);
    const runs = OUTCOMES.map(([f1, f2]) => {
      const can = ([r, c]) => f1.includes(r) && f2.includes(c);
      const hit = L.orders.map((order) => order.findIndex(can));
      const [r, c] = L.orders[0][hit[0]];
      const a = { x: L.X[0] + L.W + 6, y: L.high(hit[0]) + L.H / 2 };
      const b = { x: L.X[1] - 6, y: L.high(hit[1]) + L.H / 2 };
      return {
        can,
        hit,
        bar: kit.bar(stage, a, b),
        says: kit.line(stage, `Both lists: ${L.P[0][r]} + ${L.P[1][c]}`, 'font-size:54px;font-weight:700'),
      };
    });
    /** How far outcome k is on screen, 0 to 1. The last one stays. */
    const on = (k, lt) => {
      const T = START + k * EACH;
      return p(lt, T, 0.3) * (k < runs.length - 1 ? 1 - p(lt, T + EACH - 0.25, 0.25) : 1);
    };

    return {
      length,
      moments: { run: START, last: START + (runs.length - 1) * EACH },
      frame: [440, 1620],
      title: { word: 'Run the match', sub: params.sub ?? 'Three made-up outcomes.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, -0.2, 0.35);
        const act = runs.map((R, k) => on(k, lt));
        L.lists.forEach((list, side) => {
          put(L.heads[side], L.X[side], L.high(0) - 52, inn * out);
          list.forEach((R, i) => {
            let dim = 0;
            let mark = 0;
            runs.forEach((run, k) => {
              if (!run.can(L.orders[side][i])) dim = Math.max(dim, act[k]);
              if (run.hit[side] === i) mark = Math.max(mark, act[k]);
            });
            R.el.style.borderColor = mark > 0.5 ? 'var(--action)' : 'var(--glass-border)';
            R.badge.style.transform = `scale(${mark.toFixed(3)})`;
            put(R.el, L.X[side], L.high(i), lerp(1, 0.28, dim) * inn * out, 1 + mark * 0.04);
          });
        });
        runs.forEach((R, k) => {
          const T = START + k * EACH;
          R.bar.show(act[k] * out, p(lt, T + 0.25, 0.3, E.out));
          put(
            R.says,
            0,
            1510,
            (k < runs.length - 1 ? win(lt, T + 0.3, T + EACH - 0.2, 0.25) : p(lt, T + 0.3, 0.3)) * out,
          );
        });
      },
      // Each outcome: a sweep, then the same note twice, once for each list.
      sounds(cue) {
        runs.forEach((R, k) => {
          const T = START + k * EACH;
          cue(T, 'whoosh', 500, 0.12, { f2: 1200, dur: 0.35 });
          cue(T + 0.3, 'note', penta(5 + k), 0.36, { tau: 0.5, pan: -0.3 });
          cue(T + 0.42, 'note', penta(5 + k), 0.36, { tau: 0.5, pan: 0.3 });
        });
      },
    };
  });
})();
