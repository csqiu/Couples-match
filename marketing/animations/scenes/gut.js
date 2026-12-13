// Scene "gut": look at the row you would match on. It lifts out as one big card; a tick
// if it is what you want; if not, the card shakes and another row is dragged above it.
// Parameters: match ({ names: [a, b], ranks: [mine, yours] }), other (the two names of the
// row that moves up), says ([question, yes, no]).
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;

  PW.scene('gut', (world, params, { stage }) => {
    const M = params.match ?? { names: ['Penn', 'JHU'], ranks: [2, 2] };
    const OTHER = params.other ?? ['Duke', 'JHU'];
    const SAYS = params.says ?? ['Is this what you would want?', 'Yes: good.', 'No: fix the list.'];
    const ASK = 0.9;
    const YES = 2.8;
    const NO = 4.2;
    const DRAG = 5.6;
    const length = 8.2;
    const badge = h('span', {
      text: '✓',
      style:
        'position:absolute;right:-26px;top:-26px;width:84px;height:84px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:54px;font-weight:600;display:flex;align-items:center;justify-content:center;transform:scale(0)',
    });
    const card = h(
      'div.abs.glass',
      {
        style:
          'width:820px;height:330px;border-radius:52px;border:5px solid var(--action);box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px',
      },
      [
        h('div', { style: 'display:flex;gap:24px' }, [
          h('div.pill.row1.c1', {
            text: M.names[0],
            style:
              'width:330px;height:100px;justify-content:center;font-size:50px;font-weight:600;box-sizing:border-box',
          }),
          h('div.pill.row2.c2', {
            text: M.names[1],
            style:
              'width:330px;height:100px;justify-content:center;font-size:50px;font-weight:600;box-sizing:border-box',
          }),
        ]),
        h('div.muted', { text: `My #${M.ranks[0]} · Your #${M.ranks[1]}`, style: 'font-size:40px;font-weight:600' }),
        badge,
      ],
    );
    stage.append(card);
    const rows = [M.names, OTHER].map((names) => kit.row(stage, names, { k: 0.7, w: 760, font: 36 }));
    const hand = h('div.abs', { text: '☝', style: 'font-size:90px;z-index:5' });
    stage.append(hand);
    const says = SAYS.map((text) => kit.line(stage, text, 'font-size:58px;font-weight:700'));
    const AT = [ASK, YES, NO];

    return {
      length,
      moments: { ask: ASK, yes: YES, no: NO, drag: DRAG },
      frame: [440, 1640],
      title: { word: 'Look at it', sub: 'Given those options.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0, 0.5, E.outBack);
        const shake = lt >= NO && lt < NO + 0.7 ? Math.sin((lt - NO) * 38) * 16 * (1 - (lt - NO) / 0.7) : 0;
        const small = p(lt, DRAG - 0.5, 0.5, E.inOut);
        put(card, 130 + shake, 590, inn * (1 - small) * out, lerp(0.9, 1, inn));
        badge.style.transform = `scale(${(p(lt, YES, 0.3, E.outBack) * (1 - p(lt, NO - 0.2, 0.2))).toFixed(3)})`;
        // The two rows: the match on top, then the other row is dragged above it.
        const move = p(lt, DRAG + 0.4, 0.9, E.inOut);
        const y = [lerp(700, 830, move), lerp(830, 700, move)];
        rows.forEach((R, k) => {
          put(R.el, 160, y[k], small * out);
          R.el.style.borderColor = k && move > 0 ? 'var(--action)' : 'var(--glass-border)';
          R.el.style.zIndex = k ? 3 : 1;
        });
        put(hand, 800, y[1] + 40, small * (1 - p(lt, DRAG + 1.5, 0.3)) * out);
        says.forEach((el, k) => {
          const next = AT[k + 1] ?? Infinity;
          const o = p(lt, AT[k], 0.4) * (1 - p(lt, next - 0.3, 0.3));
          put(el, 0, 1090 + lerp(24, 0, p(lt, AT[k], 0.4, E.out)), o * out);
        });
      },
      sounds(cue) {
        cue(0.1, 'whoosh', 500, 0.2, { f2: 1400, dur: 0.5 });
        cue(YES, 'note', penta(8), 0.34, { tau: 0.6 });
        cue(NO, 'thud', 70, 0.3);
        cue(NO + 0.15, 'thud', 60, 0.22);
        cue(DRAG + 0.4, 'whoosh', 600, 0.18, { f2: 1300, dur: 0.8 });
        cue(DRAG + 1.3, 'wood', 420, 0.3);
      },
    };
  });
})();
