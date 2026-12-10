// Scene "tradeoff": two pairs side by side that the rank lists cannot put in order, each
// with a "?". First a trade between the partners' ranks, then together against apart.
// Parameters: rounds ([{ cards: [{ top, lines, gap }, { ... }], says }, ...]), cant, you
// (the two closing lines).
(() => {
  const { h, put, p, E, lerp, win, penta, kit } = PW;
  const ROUNDS = [
    {
      cards: [
        { top: 'Pair A', lines: ['My #1', 'Your #4'], gap: 0.5 },
        { top: 'Pair B', lines: ['My #3', 'Your #2'], gap: 0.5 },
      ],
      says: 'Better for me, or better for you?',
    },
    {
      cards: [
        { top: 'Together', lines: ['My #5', 'Your #6'], gap: 0.35 },
        { top: 'Apart', lines: ['My #1', 'Your #1'], gap: 1.9 },
      ],
      says: 'Together, or the ones we love?',
    },
  ];
  const X = [70, 560];
  const Y = 560;
  const W = 450;
  const H = 560;

  PW.scene('tradeoff', (world, params, { stage }) => {
    const rounds = params.rounds ?? ROUNDS;
    const FIRST = 0.5;
    const EACH = 3.6;
    const CANT = FIRST + rounds.length * EACH;
    const YOU = CANT + 1.8;
    const length = YOU + 1.5;
    const sets = rounds.map((R) => ({
      says: kit.line(stage, R.says, 'font-size:50px;font-weight:600'),
      cards: R.cards.map((C) => {
        const el = h(
          'div.abs.glass',
          {
            style: `width:${W}px;height:${H}px;border-radius:48px;border:4px solid var(--glass-border);box-sizing:border-box`,
          },
          [
            h('div.display', {
              text: C.top,
              style: 'position:absolute;left:0;right:0;top:44px;text-align:center;font-size:50px;font-weight:700',
            }),
            ...C.lines.map((text, side) =>
              h(`div.pill.row${side + 1}.c${side + 1}`, {
                text,
                style: `position:absolute;left:75px;width:300px;top:${330 + side * 100}px;height:80px;box-sizing:border-box;justify-content:center;font-size:38px`,
              }),
            ),
          ],
        );
        const ask = h('span.display', {
          text: '?',
          style:
            'position:absolute;right:-18px;top:-18px;width:84px;height:84px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:54px;font-weight:700;display:flex;align-items:center;justify-content:center',
        });
        el.append(ask);
        stage.append(el);
        return { el, ask, gap: C.gap, pair: kit.pair(stage, 120) };
      }),
    }));
    const cant = kit.line(stage, params.cant ?? "Your ranks can't answer these.", 'font-size:56px;font-weight:700');
    const you = kit.line(
      stage,
      params.you ?? 'Only you two can.',
      'font-size:56px;font-weight:700;color:var(--accent)',
    );

    return {
      length,
      moments: { first: FIRST, second: FIRST + EACH, cant: CANT, you: YOU },
      frame: [440, 1560],
      title: { word: "What's left", sub: 'The real trade-offs.' },
      token(K, lt, st) {
        st.o *= 1 - win(lt, 0, length, 0.3);
      },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        sets.forEach((S, k) => {
          const T = FIRST + k * EACH;
          const last = k === sets.length - 1;
          const on = p(lt, T, 0.4, E.out) * (last ? 1 : 1 - p(lt, T + EACH - 0.3, 0.3));
          S.cards.forEach((C, i) => {
            const u = p(lt, T + i * 0.15, 0.45, E.out) * (last ? 1 : 1 - p(lt, T + EACH - 0.3, 0.3));
            put(C.el, X[i], Y + lerp(40, 0, p(lt, T + i * 0.15, 0.45, E.out)), u * out);
            C.pair.at(X[i] + W / 2, Y + 220, lerp(0.5, C.gap, p(lt, T + 0.5, 0.6, E.inOut)), u * out);
            C.ask.style.transform = `scale(${p(lt, T + 0.8 + i * 0.15, 0.3, E.outBack).toFixed(3)})`;
          });
          put(S.says, 0, 1200, on * (1 - p(lt, CANT - 0.2, 0.3)) * out);
        });
        put(cant, 0, 1200 + lerp(24, 0, p(lt, CANT, 0.4, E.out)), p(lt, CANT, 0.4) * out);
        put(you, 0, 1300 + lerp(24, 0, p(lt, YOU, 0.4, E.out)), p(lt, YOU, 0.4) * out);
      },
      // Two questioning notes for each trade-off, then a firm one for "only you two can".
      sounds(cue) {
        sets.forEach((S, k) => {
          const T = FIRST + k * EACH;
          cue(T, 'whoosh', 500, 0.16, { f2: 1300, dur: 0.5 });
          cue(T + 0.8, 'note', penta(6), 0.3, { tau: 0.3, pan: -0.3 });
          cue(T + 0.95, 'note', penta(7), 0.3, { tau: 0.3, pan: 0.3 });
        });
        cue(CANT, 'thud', 70, 0.22);
        cue(YOU, 'note', penta(9), 0.4, { tau: 0.8 });
      },
    };
  });
})();
