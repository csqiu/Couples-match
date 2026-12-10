// Scene "side-by-side": lists A and B next to each other, with a line from each pair on A
// to the same pair on B. The crossing lines show how different the two lists look.
// Parameters: ask (the closing line).
(() => {
  const { put, p, E, lerp, penta, kit } = PW;

  PW.scene('side-by-side', (world, params, { stage }) => {
    const length = 7;
    const LINES = 0.9;
    const PICK = 5.0;
    const L = PW.twoLists(stage, world);
    const links = L.orders[0].map(([r, c], i) => {
      const j = L.indexOf(1, r, c);
      const a = { x: L.X[0] + L.W + 6, y: L.high(i) + L.H / 2 };
      const b = { x: L.X[1] - 6, y: L.high(j) + L.H / 2 };
      // Pairs in the same place on both lists get a quiet line; the rest cross.
      return { i, j, bar: kit.bar(stage, a, b, i === j ? 'background:var(--muted)' : 'background:var(--partner-2)') };
    });
    const ask = kit.line(stage, params.ask ?? 'Which one is right?', 'font-size:60px;font-weight:700');

    return {
      length,
      moments: { lines: LINES, pick: PICK },
      frame: [440, 1620],
      title: { word: 'Side by side', sub: 'The same pairs, in different places.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        // The lists rise from where the scene before left them.
        const up = p(lt, 0, 0.7, E.inOut);
        const inn = p(lt, -0.2, 0.35);
        L.lists.forEach((list, side) => {
          put(L.heads[side], L.X[side], lerp(L.low(0), L.high(0), up) - 52, inn * out);
          list.forEach((R, i) => put(R.el, L.X[side], lerp(L.low(i), L.high(i), up), inn * out));
        });
        links.forEach((K) => {
          const u = p(lt, LINES + K.i * 0.18, 0.4, E.out);
          K.bar.show((K.i === K.j ? 0.5 : 0.85) * (u > 0 ? 1 : 0) * out, u);
        });
        const u = p(lt, PICK, 0.45, E.out);
        put(ask, 0, 1510 + lerp(24, 0, u), u * out);
      },
      // A swish for every line, lower for the ones that cross.
      sounds(cue) {
        links.forEach((K) =>
          cue(LINES + K.i * 0.18, 'whoosh', K.i === K.j ? 1200 : 700, 0.1, { f2: K.i === K.j ? 1300 : 1100, dur: 0.3 }),
        );
        cue(PICK, 'pop', penta(6), 0.26);
      },
    };
  });
})();
