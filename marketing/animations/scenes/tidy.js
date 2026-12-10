// Scene "tidy": lists A and B slide together into one list, shown in an order that is easy
// to read. Then a bracket and a tag mark neighbouring rows that could go in either order.
// Parameters: tag, says (the two lines under the list, in order).
(() => {
  const { h, put, p, E, lerp, win, penta, kit } = PW;
  const X = 150;
  const Y = (i) => 500 + i * 100;

  PW.scene('tidy', (world, params, { stage }) => {
    const length = 11.2;
    const MERGE = 0.5;
    const PAIRWISE = 3.6;
    const TAGS = 8.2;
    const L = PW.twoLists(stage, world);
    const K = 0.62;
    const W = 640;
    const rows = L.orders[0].map(([r, c], i) =>
      kit.row(stage, [L.P[0][r], L.P[1][c]], { k: K, w: W, num: i + 1, font: 28 }),
    );
    const H = 148 * K;
    // Neighbours can swap where the list steps from one of the first partner's programs
    // to the next: the row with the better program for each of them is above both.
    const swaps = [];
    for (let i = 0; i + 1 < rows.length; i++) if (L.orders[0][i][0] !== L.orders[0][i + 1][0]) swaps.push(i);
    const tags = swaps.map((i) => {
      const bracket = h('div.abs', {
        style: `width:18px;height:${(100 + H - 30).toFixed(0)}px;border:5px solid var(--action);border-left:0;border-radius:0 16px 16px 0;box-sizing:border-box`,
      });
      const tag = h('div.abs.pill', {
        text: params.tag ?? 'Either order',
        style:
          'padding:12px 22px;font-size:28px;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
      });
      stage.append(bracket, tag);
      return { i, bracket, tag };
    });
    const says = (params.says ?? ['One list, easy to read.', 'Marked: these could swap.']).map((text) =>
      kit.line(stage, text, 'font-size:54px;font-weight:700'),
    );

    return {
      length,
      moments: { merge: MERGE, pairwise: PAIRWISE, tags: TAGS },
      frame: [440, 1620],
      title: { word: 'Same list', sub: 'As far as the match is concerned.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, -0.2, 0.35);
        // The two lists slide into the middle and become one.
        const m = p(lt, MERGE, 1.0, E.inOut);
        const one = p(lt, MERGE + 0.7, 0.5);
        L.lists.forEach((list, side) => {
          put(L.heads[side], lerp(L.X[side], 340, m), L.high(0) - 52, inn * (1 - p(lt, MERGE, 0.4)) * out);
          list.forEach((R, i) => put(R.el, lerp(L.X[side], 340, m), L.high(i), inn * (1 - one) * out));
        });
        rows.forEach((R, i) => put(R.el, X, Y(i), one * out));
        tags.forEach((T, k) => {
          const u = p(lt, TAGS + k * 0.35, 0.4, E.outBack);
          put(T.bracket, X + W + 10, Y(T.i) + 15, (u > 0 ? 1 : 0) * Math.min(1, u * 2) * out);
          put(
            T.tag,
            X + W + 40,
            Y(T.i) + 100 - 4 + H / 2 - 50 - 26,
            (u > 0 ? 1 : 0) * Math.min(1, u * 2) * out,
            lerp(0.6, 1, u),
          );
        });
        put(says[0], 0, 1480, win(lt, PAIRWISE + 1.4, TAGS - 0.1, 0.3) * out);
        put(says[1], 0, 1480, p(lt, TAGS + 0.5, 0.4) * out);
      },
      // The lists close with a knock, the list settles with a chime, a pop for each tag.
      sounds(cue) {
        cue(MERGE, 'whoosh', 900, 0.16, { f2: 500, dur: 0.9 });
        cue(MERGE + 0.95, 'wood', 400, 0.3);
        cue(MERGE + 1.0, 'note', penta(7), 0.4, { tau: 0.8 });
        cue(PAIRWISE + 1.4, 'tick', 1000, 0.18);
        tags.forEach((T, k) => cue(TAGS + k * 0.35, 'pop', penta(6 + k * 2), 0.26));
      },
    };
  });
})();
