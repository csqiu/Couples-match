// Scene "full": the finished list as Pairwise builds it: the top rows with their distances,
// then the No Match rows at the end, and how many rows there are in all.
// Parameters: pairs ([[row, column], ...] of the top rows), count, says.
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const K = 0.66;
  const W = 700;
  const X = 56;
  const STEP = 110;
  const TOP = 520;

  PW.scene('full', (world, params, { stage }) => {
    const { N, PROGRAMS } = world;
    const length = 4.5;
    const pairs = params.pairs ?? [
      [0, 0],
      [2, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ];
    const opts = (num) => ({ k: K, w: W, num, font: 30 });
    const rows = pairs.map(([r, c], i) => PW.mileRow(stage, world, r, c, opts(i + 1)));
    const dots = h('div.abs.muted', { text: '⋮', style: `width:${W}px;text-align:center;font-size:54px` });
    stage.append(dots);
    const nets = [
      [N * N + 1, PROGRAMS[0][0][0], 1],
      [N * N + 2 * N, PROGRAMS[1][N - 1][0], 0],
    ].map(([num, name, blank]) => {
      const R = kit.row(stage, blank ? [name, ''] : ['', name], opts(num));
      PW.noMatchPill(R.pills[blank]);
      return R;
    });
    const count = kit.line(
      stage,
      params.count ?? `${N * N + 2 * N} rows, built for you`,
      'font-size:68px;font-weight:700',
    );
    const says = h('div.abs.muted', {
      text: params.says ?? 'Every combination, from your preferences.',
      style: 'left:0;width:1080px;text-align:center;font-size:40px;font-weight:500',
    });
    stage.append(says);
    const H = 148 * K;

    return {
      length,
      moments: { count: 2.0 },
      frame: [440, 1700],
      title: { word: 'In Pairwise', sub: 'The full list is built for you.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        rows.forEach((R, i) => {
          const u = p(lt, 0.1 + i * 0.1, 0.4, E.out);
          put(R.el, X, TOP + i * STEP + (1 - u) * 30, u * out);
          put(R.miles, X + W + 18, TOP + i * STEP + H / 2 - 26, u * out);
        });
        const base = TOP + rows.length * STEP;
        put(dots, X, base - 8, p(lt, 0.7, 0.3) * out);
        nets.forEach((R, i) => {
          const u = p(lt, 0.9 + i * 0.12, 0.4, E.out);
          put(R.el, X, base + 64 + i * STEP + (1 - u) * 30, u * out);
        });
        const u = p(lt, 2.0, 0.45, E.out);
        put(count, 0, 1470 + lerp(30, 0, u), u * out);
        put(says, 0, 1570, p(lt, 2.4, 0.4) * out);
      },
      // A run up the scale, one note per row, and a chime for the count.
      sounds(cue) {
        cue(0.05, 'whoosh', 400, 0.2, { f2: 1500, dur: 0.8 });
        for (let i = 0; i < rows.length + 2; i++) cue(0.15 + i * 0.1, 'note', penta(5 + i), 0.26, { tau: 0.25 });
        cue(2.0, 'note', penta(12), 0.36, { tau: 0.7 });
      },
    };
  });
})();
