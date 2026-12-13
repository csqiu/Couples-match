// Scene "tries": four more made-up results, one card each. A card shows which programs
// each partner could get (solid marks) and, on a small list, the row they would match on.
// Parameters: tries ([{ label, can: [[...], [...]], row }, ...], four of them), says.
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const CW = 440;
  const CH = 440;
  const AT = [
    [90, 540],
    [550, 540],
    [90, 1000],
    [550, 1000],
  ];

  PW.scene('tries', (world, params, { stage }) => {
    const TRIES = params.tries ?? [
      {
        label: 'A bad year for me',
        can: [
          [3, 4],
          [0, 1, 2],
        ],
        row: 2,
      },
      {
        label: 'A bad year for you',
        can: [
          [0, 1],
          [3, 4],
        ],
        row: 3,
      },
      { label: 'A bad year for both', can: [[4], [3, 4]], row: 5 },
      { label: 'Both great, far apart', can: [[0], [0]], row: 4 },
    ];
    const FIRST = 1.0;
    const EACH = 1.5;
    const SAYS = FIRST + TRIES.length * EACH + 0.2;
    const length = SAYS + 2.6;
    const cards = TRIES.map((T) => {
      const marks = [0, 1].map((side) =>
        h(
          'div',
          { style: 'display:flex;flex-direction:column;gap:8px' },
          [0, 1, 2, 3, 4].map((i) =>
            h(`div.pill.row${side + 1}.c${side + 1}`, {
              style: `width:150px;height:22px;box-sizing:border-box;opacity:${T.can[side].includes(i) ? 1 : 0.22}`,
            }),
          ),
        ),
      );
      const bars = [0, 1, 2, 3, 4, 5, 6].map((i) =>
        h('div', {
          style: `width:340px;height:14px;border-radius:7px;background:rgba(40,44,40,0.22);opacity:${i < T.row ? 0.35 : 1}`,
        }),
      );
      const el = h(
        'div.abs.glass',
        {
          style: `width:${CW}px;height:${CH}px;border-radius:44px;border:4px solid var(--glass-border);box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:22px;padding:28px 0`,
        },
        [
          h('div.display', { text: T.label, style: 'font-size:34px;font-weight:700' }),
          h('div', { style: 'display:flex;gap:28px' }, marks),
          h('div', { style: 'display:flex;flex-direction:column;gap:9px;margin-top:6px' }, bars),
        ],
      );
      stage.append(el);
      return { el, bar: bars[T.row] };
    });
    const says = kit.line(
      stage,
      params.says ?? 'Each one tests a different part of the list.',
      'font-size:46px;font-weight:700',
    );

    return {
      length,
      moments: { first: FIRST, second: FIRST + EACH, third: FIRST + 2 * EACH, fourth: FIRST + 3 * EACH, says: SAYS },
      frame: [440, 1640],
      title: { word: 'Then try another', sub: 'Make up a different result.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        cards.forEach((C, k) => {
          const T = FIRST + k * EACH;
          const o = p(lt, T, 0.35);
          put(C.el, AT[k][0], AT[k][1] + lerp(30, 0, p(lt, T, 0.4, E.out)), o * out);
          const hit = lt >= T + 0.6;
          C.bar.style.background = hit ? 'var(--action)' : 'rgba(40,44,40,0.22)';
          C.bar.style.transform = `scaleY(${lerp(1, 1.8, p(lt, T + 0.6, 0.3, E.outBack)).toFixed(3)})`;
        });
        put(says, 0, 1510 + lerp(24, 0, p(lt, SAYS, 0.4, E.out)), p(lt, SAYS, 0.4) * out);
      },
      sounds(cue) {
        TRIES.forEach((_, k) => {
          cue(FIRST + k * EACH, 'pop', penta(4 + k), 0.24);
          cue(FIRST + k * EACH + 0.6, 'wood', 380 + k * 30, 0.22);
        });
        [6, 8, 10].forEach((s, k) => cue(SAYS + k * 0.05, 'note', penta(s), 0.3, { tau: 0.8 }));
      },
    };
  });
})();
