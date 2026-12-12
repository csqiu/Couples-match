// Scene "seats": both partners rank the same program. With two open spots they both fit.
// With one spot taken, either of them fits alone but not both, and they jostle for it.
// Parameters: program (its name), says (the five captions, in order).
(() => {
  const { h, put, p, E, lerp, win, clamp, penta, kit } = PW;
  const SEAT = [
    { x: 440, y: 960 },
    { x: 640, y: 960 },
  ];
  const HOME = [
    { x: 440, y: 590 },
    { x: 640, y: 590 },
  ];

  /** A point that moves through [time, x, y] keys, easing between them. */
  const track = (keys) => (t) => {
    let at = keys[0];
    for (let k = 1; k < keys.length; k++) {
      const u = p(t, keys[k - 1][0], keys[k][0] - keys[k - 1][0], E.inOut);
      if (t >= keys[k - 1][0]) at = [0, lerp(keys[k - 1][1], keys[k][1], u), lerp(keys[k - 1][2], keys[k][2], u)];
    }
    return { x: at[1], y: at[2] };
  };

  PW.scene('seats', (world, params, { stage }) => {
    const NEED = 4.5;
    const EITHER = 7.6;
    const BOTH = 10.7;
    const COMPETE = 11.6;
    const length = 14.6;
    const box = h(
      'div.abs.glass',
      {
        style:
          'width:560px;height:340px;border-radius:48px;border:4px solid var(--glass-border);box-sizing:border-box;text-align:center;padding-top:26px;font-size:44px;font-weight:700',
      },
      h('span.display', { text: params.program ?? world.PROGRAMS[0][2][0] }),
    );
    stage.append(box);
    const holes = SEAT.map(() => {
      const el = h('i.abs', {
        style:
          'width:136px;height:136px;margin:-68px 0 0 -68px;border-radius:50%;box-sizing:border-box;border:4px dashed color-mix(in srgb, var(--muted) 70%, transparent)',
      });
      stage.append(el);
      return el;
    });
    const taken = h('i.abs', {
      style:
        'width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;background:color-mix(in srgb, var(--muted) 55%, transparent)',
    });
    const takenTag = h('div.abs.muted', {
      text: 'taken',
      style: 'width:136px;text-align:center;font-size:28px;font-weight:600',
    });
    stage.append(taken, takenTag);
    const dots = [kit.dot(stage, 1, 120), kit.dot(stage, 2, 120)];
    const mark = h('span.abs', {
      style:
        'width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;color:var(--action-fg);font-size:52px;font-weight:600;display:flex;align-items:center;justify-content:center',
    });
    stage.append(mark);
    const [s1, s2] = SEAT;
    const [h1, h2] = HOME;
    const paths = [
      track([
        [0.5, h1.x, h1.y],
        [NEED, h1.x, h1.y],
        [NEED + 0.5, s1.x, s1.y],
        [EITHER, s1.x, s1.y],
        [EITHER + 0.4, h1.x, h1.y],
        [8.4, h1.x, h1.y],
        [8.8, s1.x, s1.y],
        [9.1, s1.x, s1.y],
        [9.4, h1.x, h1.y],
        [BOTH, h1.x, h1.y],
        [BOTH + 0.4, s1.x - 56, s1.y - 44],
      ]),
      track([
        [0.5, h2.x, h2.y],
        [NEED, h2.x, h2.y],
        [NEED + 0.5, s2.x, s2.y],
        [EITHER, s2.x, s2.y],
        [EITHER + 0.4, h2.x, h2.y],
        [9.5, h2.x, h2.y],
        [9.9, s1.x, s1.y],
        [10.2, s1.x, s1.y],
        [10.5, h2.x, h2.y],
        [BOTH, h2.x, h2.y],
        [BOTH + 0.4, s1.x + 56, s1.y - 44],
      ]),
    ];
    // When the tick or cross shows: [from, until, good].
    const MARKS = [
      [NEED + 0.5, EITHER, true],
      [8.8, 9.2, true],
      [9.9, 10.3, true],
      [BOTH + 0.4, length, false],
    ];
    const says = (
      params.says ?? [
        'You both rank the same program.',
        'Two open spots: you both fit.',
        'One spot left: either of you fits.',
        'Room for one is not room for two.',
        'You can end up competing with each other.',
      ]
    ).map((text) =>
      kit.line(stage, text, 'left:90px;width:900px;font-size:60px;font-weight:700;line-height:1.15;text-wrap:balance'),
    );
    const WHEN = [0.6, NEED + 0.4, EITHER + 0.4, BOTH + 0.3, COMPETE + 0.6, length + 1];

    return {
      length,
      moments: { need: NEED, either: EITHER, both: BOTH, compete: COMPETE },
      frame: [440, 1560],
      title: { n: 2, word: 'Same program', sub: 'Two of you need two open spots.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0.1, 0.4, E.out);
        put(box, 260, 760 + (1 - inn) * 30, inn * out);
        holes.forEach((el, i) => put(el, SEAT[i].x, SEAT[i].y, inn * out));
        const t = p(lt, EITHER + 0.5, 0.5, E.out);
        put(taken, lerp(1000, s2.x, t), s2.y, t * out);
        put(takenTag, s2.x - 68, s2.y + 76, p(lt, EITHER + 0.9, 0.3) * out);
        dots.forEach((el, i) => {
          const at = paths[i](lt);
          // Jostling for the one spot: they take turns leaning in.
          const push = lt > COMPETE ? Math.sin((lt - COMPETE) * 5 + i * Math.PI) * 26 * clamp(lt - COMPETE) : 0;
          const bump =
            Math.sin(clamp((lt - BOTH - 0.4) / 0.4) * Math.PI * 3) * 10 * (1 - clamp((lt - BOTH - 0.4) / 0.4));
          put(el, at.x + (i ? -1 : 1) * push + (i ? 1 : -1) * bump, at.y, p(lt, 0.5 + i * 0.12, 0.3) * out);
        });
        let shown = 0;
        MARKS.forEach(([a, b, good]) => {
          const o = win(lt, a, b, 0.15);
          if (o <= 0) return;
          shown = o;
          mark.textContent = good ? '✓' : '✕';
          mark.style.background = good ? 'var(--accent)' : 'var(--band-apart)';
        });
        put(mark, 790, 790, shown * out, lerp(0.6, 1, shown));
        says.forEach((el, i) => put(el, 0, 1230, win(lt, WHEN[i], WHEN[i + 1] - 0.1, 0.3) * out));
      },
      // Soft landings for each time someone takes a spot, a knock when both try for one.
      sounds(cue) {
        cue(0.5, 'pop', penta(5), 0.22);
        cue(0.62, 'pop', penta(7), 0.22);
        cue(NEED + 0.45, 'wood', 420, 0.26);
        cue(NEED + 0.55, 'note', penta(8), 0.34, { tau: 0.7 });
        cue(EITHER + 0.9, 'thud', 90, 0.2);
        cue(8.8, 'note', penta(6), 0.26, { tau: 0.4 });
        cue(9.9, 'note', penta(7), 0.26, { tau: 0.4 });
        cue(BOTH + 0.4, 'wood', 260, 0.34);
        cue(BOTH + 0.45, 'note', penta(1), 0.3, { tau: 0.6 });
        for (let k = 0; k < 4; k++) cue(COMPETE + 0.3 + k * 0.63, 'tick', 900, 0.16);
      },
    };
  });
})();
