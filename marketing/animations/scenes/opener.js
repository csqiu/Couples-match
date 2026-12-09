// Scene "opener": the title card of a clip in a series. A small Pairwise logo, then the
// clip's title in large words under it.
// Parameters: text (the title), small (a quieter line underneath), length (seconds,
// default 6).
(() => {
  const { h, logo, put, p, E, lerp, win, penta } = PW;

  PW.scene('opener', (world, params, { stage }) => {
    const length = params.length ?? 6;
    const TITLE = 0.7;
    const mark = h('div.abs', { style: 'left:0;width:1080px;display:flex;justify-content:center' }, logo(64));
    const rule = h('div.abs', { style: 'width:120px;height:6px;border-radius:3px;background:var(--action)' });
    const title = h('div.abs.display', {
      text: params.text ?? '',
      style:
        'left:80px;width:920px;text-align:center;font-size:108px;font-weight:700;line-height:1.1;text-wrap:balance',
    });
    const small = h('div.abs.muted', {
      text: params.small ?? '',
      style: 'left:90px;width:900px;text-align:center;font-size:44px;font-weight:500',
    });
    stage.append(mark, rule, title, small);

    return {
      length,
      moments: { title: TITLE },
      frame: [560, 1340],
      title: null,
      token(K, lt, st) {
        st.o *= 1 - win(lt, 0, length, 0.3);
      },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0.1, 0.5, E.out);
        put(mark, 0, 640 + lerp(20, 0, inn), inn * out);
        const drawn = p(lt, 0.4, 0.5, E.out);
        put(rule, 480, 762, drawn * out, 1, 0, 1);
        rule.style.clipPath = `inset(0 ${((1 - drawn) * 50).toFixed(1)}% 0 ${((1 - drawn) * 50).toFixed(1)}%)`;
        const u = p(lt, TITLE, 0.55, E.out);
        put(title, 0, 830 + lerp(40, 0, u), u * out);
        put(small, 0, 830 + title.offsetHeight + 44 + lerp(40, 0, u), p(lt, TITLE + 0.4, 0.4) * out);
      },
      // The logo's chord, quietly, then a pop for the title.
      sounds(cue) {
        [0, 2, 3].forEach((step, k) => cue(0.1 + k * 0.045, 'note', penta(step), 0.3, { tau: 0.8 }));
        cue(TITLE, 'pop', 520, 0.26);
      },
    };
  });
})();
