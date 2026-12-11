// Scene "result": a Match Day card with the pair the couple matched at, and a line under
// it. Then the card steps back for a closing note and a "next video" pill.
// Parameters: pair ([row, column]), head, good, note, next.
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;

  PW.scene('result', (world, params, { stage }) => {
    const { PROGRAMS } = world;
    const OPEN = 0.3;
    const GOOD = 2.2;
    const CAVEATS = 5.0;
    const length = 8.8;
    const [r, c] = params.pair ?? [2, 0];
    const T = world.tok(r, c);
    const pill = (side, name) =>
      h(`div.pill.row${side + 1}.c${side + 1}`, {
        text: name,
        style: 'width:300px;height:92px;box-sizing:border-box;justify-content:center;font-size:42px',
      });
    const card = h(
      'div.abs.glass',
      {
        style:
          'width:820px;height:600px;border-radius:56px;border:4px solid var(--glass-border);box-sizing:border-box;padding:56px 40px;text-align:center;box-shadow:var(--shadow-soft)',
      },
      [
        h('div.mono.muted', { text: 'MATCH DAY', style: 'font-size:32px;font-weight:600;letter-spacing:0.18em' }),
        h('div.display', {
          text: params.head ?? 'You matched',
          style: 'margin-top:26px;font-size:92px;font-weight:700',
        }),
        h('div', { style: 'margin-top:44px;display:flex;justify-content:center;align-items:center;gap:22px' }, [
          pill(0, PROGRAMS[0][r][0]),
          h('span.muted', { text: '+', style: 'font-size:44px;font-weight:600' }),
          pill(1, PROGRAMS[1][c][0]),
        ]),
        h(
          'div',
          { style: 'margin-top:40px;display:flex;justify-content:center' },
          h('span.pill', {
            text: `${world.milesText(T.mi)} apart`,
            style: `padding:12px 28px;font-size:34px;color:var(--band-${T.band});background:color-mix(in srgb, var(--band-${T.band}) 13%, transparent)`,
          }),
        ),
      ],
    );
    stage.append(card);
    const good = kit.line(
      stage,
      params.good ?? 'As good as it could have been.',
      'left:90px;width:900px;font-size:60px;font-weight:700;line-height:1.15;text-wrap:balance',
    );
    const note = kit.line(stage, params.note ?? 'A few caveats', 'font-size:96px;font-weight:700');
    const next = h('div.abs.pill', {
      text: params.next ?? 'Next video →',
      style:
        'padding:20px 44px;font-size:44px;font-weight:600;white-space:nowrap;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-button)',
    });
    stage.append(next);

    return {
      length,
      moments: { open: OPEN, good: GOOD, caveats: CAVEATS },
      frame: [440, 1560],
      title: null,
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const u = p(lt, OPEN, 0.55, E.outBack);
        const back = p(lt, CAVEATS - 0.2, 0.6, E.inOut);
        put(
          card,
          130,
          lerp(560, 330, back),
          clamp(u * 2) * lerp(1, 0.55, back) * out,
          lerp(0.8, 1, u) * lerp(1, 0.62, back),
        );
        const g = p(lt, GOOD, 0.45, E.out);
        put(good, 0, 1250 + lerp(30, 0, g), g * (1 - p(lt, CAVEATS - 0.3, 0.3)));
        const n = p(lt, CAVEATS + 0.2, 0.5, E.out);
        put(note, 0, 1090 + lerp(40, 0, n), n * out);
        const b = p(lt, CAVEATS + 0.8, 0.4, E.outBack);
        put(next, 540 - next.offsetWidth / 2, 1280, clamp(b * 2) * out, lerp(0.7, 1, b));
      },
      // A chord as the card opens, a soft note for the line, a pop for the closing note.
      sounds(cue) {
        cue(OPEN - 0.1, 'whoosh', 500, 0.2, { f2: 1500, dur: 0.5 });
        [0, 2, 3, 5].forEach((s, k) => cue(OPEN + 0.25 + k * 0.045, 'note', penta(s + 5), 0.36, { tau: 0.9 }));
        cue(GOOD, 'note', penta(9), 0.3, { tau: 0.7 });
        cue(CAVEATS + 0.2, 'pop', 520, 0.26);
        cue(CAVEATS + 0.8, 'pop', penta(7), 0.22);
      },
    };
  });
})();
