// Scene "stages": two circles and a question mark, then one pair for each stage of a
// relationship. The closer the couple, the more the circles overlap.
// Parameters: stages ([[label, gap], ...], gap in circle widths), close (the last line).
(() => {
  const { h, put, p, E, lerp, clamp, win, penta, kit } = PW;
  const SIZE = 170;
  const X = 270;
  const Y = (i) => 700 + i * 290;

  PW.scene('stages', (world, params, { stage }) => {
    const length = 6;
    const ROWS = params.stages ?? [
      ['Married', 0.5],
      ['Engaged', 0.9],
      ['Dating a year', 1.4],
    ];
    const T = (i) => 2.0 + i * 0.75;
    const LOOK = T(ROWS.length - 1) + 1.1;
    const question = kit.line(stage, '?', 'font-size:260px;font-weight:700;color:var(--muted);line-height:1');
    const pairs = ROWS.map(() => kit.pair(stage, SIZE));
    const labels = ROWS.map(([text]) => {
      const el = h('div.abs.display', { text, style: 'left:530px;width:540px;font-size:68px;font-weight:700' });
      stage.append(el);
      return el;
    });
    const close = kit.line(stage, params.close ?? 'Worth a look.', 'font-size:64px;color:var(--accent)');

    return {
      length,
      moments: { rows: T(0), look: LOOK },
      frame: [480, 1700],
      title: { word: 'Couples match?', sub: 'Wherever the two of you are.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, 0.15, 0.7, E.out);
        // The first pair opens the scene, large and apart, then becomes the first row.
        const settle = p(lt, T(0) - 0.3, 0.7);
        pairs.forEach((P, i) => {
          const bump = 1 + 0.1 * Math.sin(clamp((lt - LOOK - i * 0.09) / 0.45) * Math.PI);
          if (i === 0) {
            const gap = lerp(lerp(5, 2.2, inn), ROWS[0][1], settle);
            return P.at(lerp(540, X, settle), lerp(900, Y(0), settle), gap, inn * out, lerp(1.5, 1, settle) * bump);
          }
          const u = p(lt, T(i), 0.55, E.out);
          P.at(X, Y(i), ROWS[i][1] + (1 - u) * 1.1, clamp(u * 3) * out, lerp(0.7, 1, u) * bump);
        });
        put(question, 0, 770, win(lt, 0.55, T(0) - 0.35, 0.3) * out, lerp(0.6, 1, p(lt, 0.55, 0.4, E.outBack)));
        labels.forEach((el, i) => {
          const u = p(lt, T(i) + 0.15, 0.4, E.out);
          put(el, lerp(40, 0, u), Y(i) - 44, u * out);
        });
        const u = p(lt, LOOK, 0.4, E.out);
        put(close, 0, 1575 + lerp(24, 0, u), u * out);
      },
      // The two circles arrive, a note for each stage, and a small chord to close.
      sounds(cue) {
        cue(0.15, 'whoosh', 500, 0.2, { f2: 1300, dur: 0.7 });
        cue(0.6, 'pop', 620, 0.24);
        ROWS.forEach((R, i) => {
          cue(T(i) + (i ? 0 : 0.2), 'note', penta(5 + i * 2), 0.36, { tau: 0.5 });
          cue(T(i) + (i ? 0.25 : 0.4), 'pop', 420 + i * 60, 0.16);
        });
        [7, 9, 12].forEach((step, k) => cue(LOOK + k * 0.05, 'note', penta(step), 0.36, { tau: 0.8 }));
      },
    };
  });
})();
