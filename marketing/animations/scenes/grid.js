// Scene "grid": every program meets every program. A pair forms in each cell, one
// diagonal at a time, and a counter runs up to the total.
(() => {
  const { h, put, p, E, penta } = PW;

  PW.scene('grid', (world, params, { stage, start }) => {
    const { N } = world;
    const span = 2 * (N - 1) * 0.11;
    const length = 1.0 + span + 0.55 + 1.03;
    world.grid = { start, end: start + length };
    world.showTokens();
    const born = (K) => 1.0 + (K.r + K.c) * 0.11;
    const count = h('div.abs.display', {
      style: 'left:0;width:1080px;text-align:center;font-size:96px;font-weight:700',
    });
    stage.append(count);

    return {
      length,
      moments: { total: 1.03 + span + 0.75 },
      frame: [580, 1720],
      title: { n: 2, word: 'Pair up', sub: 'Every program with every program.' },
      token(K, lt, st) {
        st.form = p(lt, born(K), 0.55, E.out);
      },
      render(lt) {
        count.textContent = `${world.tokens.filter((K) => lt >= born(K) + 0.3).length} pairs`;
        put(count, 0, 1600, p(lt, 1.0, 0.3) * (1 - p(lt, length - 0.1, 0.3)));
      },
      // The lists swing into a grid, then a rising pop for each diagonal of pairs.
      sounds(cue) {
        cue(-0.05, 'whoosh', 400, 0.3, { f2: 1700, dur: 0.9 });
        for (let d = 0; d <= 2 * (N - 1); d++)
          cue(1.0 + d * 0.11 + 0.4, 'pop', penta(d), 0.14 + 0.012 * Math.min(d + 1, 2 * N - 1 - d));
        cue(1.0 + span + 0.75, 'note', penta(12), 0.4, { tau: 0.6 });
      },
    };
  });
})();
