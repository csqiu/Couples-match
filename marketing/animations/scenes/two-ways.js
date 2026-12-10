// Scene "two-ways": a grid of every pair (rows are the first partner's programs, columns
// the second partner's) is read row by row into list A, then column by column into list B.
// Also PW.twoLists, the two lists themselves, which the scenes after this one draw again.
// Parameters: none.
(() => {
  const { h, put, p, E, lerp, clamp, kit } = PW;

  /** Lists A (row by row) and B (column by column) of every pair, as small list lines. */
  PW.twoLists = (stage, world) => {
    const N = Math.min(world.N, 3);
    const P = world.PROGRAMS.map((list) => list.map((x) => x[0]));
    const orders = [[], []];
    for (let a = 0; a < N; a++)
      for (let b = 0; b < N; b++) {
        orders[0].push([a, b]);
        orders[1].push([b, a]);
      }
    const K = 0.52;
    const W = 400;
    const lists = orders.map((order) =>
      order.map(([r, c], i) => kit.row(stage, [P[0][r], P[1][c]], { k: K, w: W, num: i + 1, font: 24 })),
    );
    const heads = ['List A', 'List B'].map((text) => {
      const el = h('div.abs.muted', { text, style: `width:${W}px;text-align:center;font-size:32px;font-weight:600` });
      stage.append(el);
      return el;
    });
    return {
      N,
      P,
      orders,
      lists,
      heads,
      W,
      H: 148 * K,
      X: [40, 640],
      /** Where a pair sits on a list (side 0 is A, 1 is B). */
      indexOf: (side, r, c) => orders[side].findIndex(([a, b]) => a === r && b === c),
      /** Row tops while the grid is above the lists, and once the lists stand alone. */
      low: (i) => 990 + i * 82,
      high: (i) => 540 + i * 100,
    };
  };

  PW.scene('two-ways', (world, params, { stage }) => {
    const length = 14;
    const A = [2.0, 4.6, 6.6];
    const B = [9.6, 11.4, 12.4];
    const STEP = 0.3;
    const GX = 415;
    const GY = 570;
    const cellAt = (r, c) => ({ x: GX + c * 170, y: GY + r * 120 });
    const L = PW.twoLists(stage, world);
    const { N, P } = L;
    const heads = [0, 1].map((side) =>
      Array.from({ length: N }, (_, i) =>
        kit.chip(stage, side, P[side][i], `width:${side ? 150 : 200}px;height:64px;font-size:28px`),
      ),
    );
    const cells = [];
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const el = h('div.abs.glass', {
          style:
            'width:150px;height:104px;border-radius:26px;border:4px solid var(--glass-border);box-sizing:border-box',
        });
        stage.append(el);
        cells.push({ r, c, el, pair: kit.pair(stage, 46) });
      }
    /** When a pair is read into each list. */
    const readAt = (side, r, c) => (side ? B[c] + r * STEP : A[r] + c * STEP);

    return {
      length,
      moments: { a1: A[0], a2: A[1], a3: A[2], b1: B[0], b2: B[1], b3: B[2] },
      frame: [450, 1740],
      title: { word: 'Two ways', sub: 'The same nine pairs, in two orders.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        heads.forEach((list, side) =>
          list.forEach((el, i) => {
            const u = p(lt, 0.2 + i * 0.08 + side * 0.15, 0.45, E.outBack);
            // The header of the row or column being read stands out.
            const T = side ? B[i] : A[i];
            const on = clamp((lt - T) / 0.2) * clamp((T + N * STEP + 0.3 - lt) / 0.3);
            if (side) put(el, cellAt(0, i).x, GY - 84, clamp(u * 2) * out, lerp(0.7, 1, u) * (1 + on * 0.1));
            else put(el, GX - 220, cellAt(i, 0).y + 20, clamp(u * 2) * out, lerp(0.7, 1, u) * (1 + on * 0.1));
          }),
        );
        cells.forEach((K) => {
          const u = p(lt, 0.5 + (K.r + K.c) * 0.08, 0.4, E.out);
          const hit = [0, 1].reduce((most, side) => {
            const T = readAt(side, K.r, K.c);
            return Math.max(most, clamp((lt - T) / 0.12) * clamp((T + 0.45 - lt) / 0.3));
          }, 0);
          const at = cellAt(K.r, K.c);
          K.el.style.borderColor = hit > 0.3 ? 'var(--action)' : 'var(--glass-border)';
          put(K.el, at.x, at.y, u * out, 1 + hit * 0.08);
          K.pair.at(at.x + 75, at.y + 52, 0.5, u * out, 1 + hit * 0.15);
        });
        L.lists.forEach((list, side) => {
          put(L.heads[side], L.X[side], L.low(0) - 52, p(lt, (side ? B[0] : A[0]) - 0.5, 0.4) * out);
          list.forEach((R, i) => {
            const [r, c] = L.orders[side][i];
            const u = p(lt, readAt(side, r, c) + 0.1, 0.35, E.out);
            put(R.el, L.X[side] + (1 - u) * (side ? 40 : -40), L.low(i), u * out);
          });
        });
      },
      // A tick for every pair as it is read, rising along each row, then each column.
      sounds(cue) {
        cue(0.3, 'whoosh', 600, 0.14, { f2: 1400, dur: 0.6 });
        [0, 1].forEach((side) => {
          for (let r = 0; r < N; r++)
            for (let c = 0; c < N; c++)
              cue(readAt(side, r, c), 'tick', 700 + (side ? r : c) * 160, 0.2, { pan: side ? 0.3 : -0.3 });
        });
      },
    };
  });
})();
