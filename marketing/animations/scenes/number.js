// Scene "number": the pairs drop into a waiting pool at the bottom and a big number
// counts up above them.
// Parameters: value (default: how many ways the pairs could be compared), above, below,
// note (the line that follows the number).
(() => {
  const { h, put, p, E, lerp, win, penta } = PW;

  PW.scene('number', (world, params, { stage }) => {
    const { N } = world;
    const length = 2.3;
    world.showTokens();
    const value = params.value ?? (N * N * (N * N - 1)) / 2;
    const num = h('div.display', { style: 'font-size:150px;font-weight:700;line-height:1' });
    const stat = h('div.abs', { style: 'left:0;width:1080px;text-align:center' }, [
      h('div.muted', {
        text: params.above ?? `${N * N} pairs could be compared`,
        style: 'font-size:44px;font-weight:600;margin-bottom:18px',
      }),
      num,
      h('div.muted', {
        text: params.below ?? 'different ways.',
        style: 'font-size:44px;font-weight:600;margin-top:14px',
      }),
    ]);
    const note = h('div.abs.display', {
      text: params.note ?? 'You answer only the ones that matter.',
      style: 'left:0;width:1080px;text-align:center;font-size:54px;font-weight:600',
    });
    stage.append(stat, note);

    return {
      length,
      cast: true,
      moments: { start: 0.6, counted: 1.5 },
      frame: world.poolFrame,
      title: { n: 3, word: 'This or that', sub: 'It asks only the comparisons that matter most.' },
      token(K, lt, st, t) {
        const toPool = p(lt, (K.r + K.c) * 0.012, 0.7, E.inOut);
        const pool = world.poolAt(K.k, t);
        st.x = lerp(st.x, pool.x, toPool);
        st.y = lerp(st.y, pool.y, toPool);
        st.s = lerp(st.s, 30, toPool);
      },
      render(lt) {
        num.textContent = Math.round(value * p(lt, 0.6, 0.9, E.out)).toLocaleString('en-US');
        put(stat, 0, 600, win(lt, 0.6, length + 0.05, 0.3));
        put(note, 0, 1010 + lerp(24, 0, p(lt, 1.5, 0.3)), win(lt, 1.5, length + 0.05, 0.3));
      },
      // The count ticks up, then a chime.
      sounds(cue) {
        cue(-0.05, 'whoosh', 1500, 0.3, { f2: 350, dur: 0.8 });
        for (let k = 0; k < 14; k++) cue(0.6 + 0.9 * (1 - Math.pow(1 - k / 14, 2)), 'tick', 900 + k * 70, 0.2);
        cue(1.5, 'note', penta(9), 0.36, { tau: 0.5 });
        cue(1.6, 'pop', 440, 0.22);
      },
    };
  });
})();
