// Scene "higher": the common-sense rule on one example. Two pairs side by side; a tick
// for each way the first is at least as good (my rank, your rank, distance); then it
// goes above the other with no question asked.
// Parameters: pairs ([{ mine, yours, mi }, { ... }]: ranks and miles of the two pairs),
// checks (the three lines), says (the closing line).
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const W = 440;
  const H = 430;
  const X = [80, 560];
  const Y = 580;

  PW.scene('higher', (world, params, { stage }) => {
    const PAIRS = params.pairs ?? [
      { mine: 2, yours: 3, mi: 12 },
      { mine: 4, yours: 5, mi: 112 },
    ];
    const CHECKS = params.checks ?? ['Better for me', 'Better for you', 'No farther apart'];
    const ME = 1.0;
    const YOU = 2.0;
    const NEAR = 3.0;
    const UP = 4.4;
    const length = 6.4;
    const AT = [ME, YOU, NEAR];
    const cards = PAIRS.map((P) => {
      const lines = [
        h('div.pill.row1.c1', {
          text: `My #${P.mine}`,
          style: 'width:300px;height:76px;justify-content:center;font-size:38px;font-weight:600;box-sizing:border-box',
        }),
        h('div.pill.row2.c2', {
          text: `Your #${P.yours}`,
          style: 'width:300px;height:76px;justify-content:center;font-size:38px;font-weight:600;box-sizing:border-box',
        }),
        h('div.pill', {
          text: `${P.mi} mi apart`,
          style:
            'width:300px;height:76px;justify-content:center;font-size:36px;font-weight:600;box-sizing:border-box;background:rgba(40,44,40,0.08)',
        }),
      ];
      const num = h('div.mono', {
        style:
          'position:absolute;left:-74px;top:170px;width:60px;text-align:center;font-size:64px;font-weight:700;color:var(--plum-deep);opacity:0',
      });
      const el = h(
        'div.abs.glass',
        {
          style: `width:${W}px;height:${H}px;border-radius:48px;border:4px solid var(--glass-border);box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px`,
        },
        [...lines, num],
      );
      stage.append(el);
      return { el, lines, num };
    });
    cards[0].num.textContent = '1';
    cards[1].num.textContent = '2';
    const checks = CHECKS.map((text) => {
      const el = h(
        'div.abs.display',
        {
          style:
            'left:0;width:1080px;display:flex;justify-content:center;align-items:center;gap:22px;font-size:54px;font-weight:700',
        },
        [
          h('span', {
            text: '✓',
            style:
              'width:64px;height:64px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:40px;display:flex;align-items:center;justify-content:center',
          }),
          h('span', { text }),
        ],
      );
      stage.append(el);
      return el;
    });
    const says = kit.line(stage, params.says ?? 'No question needed.', 'font-size:60px;font-weight:700');
    const ring = '0 0 0 6px var(--action)';

    return {
      length,
      moments: { me: ME, you: YOU, near: NEAR, higher: UP },
      frame: [440, 1640],
      title: { word: 'Already settled', sub: 'Some pairs need no question.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0, 0.4, E.out);
        const up = p(lt, UP, 0.7, E.inOut);
        cards.forEach((C, k) => {
          const x = lerp(X[k], 320, up);
          const y = lerp(Y, k ? 1050 : 560, up) + lerp(30, 0, inn);
          put(C.el, x, y, inn * (k ? lerp(1, 0.55, up) : 1) * out);
          C.el.style.borderColor = !k && lt >= UP ? 'var(--action)' : 'var(--glass-border)';
          C.num.style.opacity = up.toFixed(3);
          C.lines.forEach((line, i) => {
            const on = lt >= AT[i] && lt < (AT[i + 1] ?? UP);
            line.style.boxShadow = on ? ring : 'none';
          });
        });
        checks.forEach((el, i) => {
          const o = p(lt, AT[i], 0.35) * (1 - p(lt, UP - 0.2, 0.3));
          put(el, 0, 1090 + i * 110 + lerp(20, 0, p(lt, AT[i], 0.35, E.out)), o * out);
        });
        put(says, 0, 1560 + lerp(24, 0, p(lt, UP + 0.5, 0.4, E.out)), p(lt, UP + 0.5, 0.4) * out);
      },
      // A rising note for each tick, a whoosh as the pair goes up.
      sounds(cue) {
        AT.forEach((T, i) => cue(T, 'note', penta(4 + i * 2), 0.32, { tau: 0.5 }));
        cue(UP, 'whoosh', 500, 0.22, { f2: 1500, dur: 0.7 });
        cue(UP + 0.6, 'wood', 420, 0.3);
      },
    };
  });
})();
