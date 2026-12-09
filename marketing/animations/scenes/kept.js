// Scene "kept": the two lists each partner would rank alone turn into the sides of a
// grid, and a pair forms in every cell. Everything from the solo lists is still there.
// Parameters: count (programs each, 3 to 5), after (the closing line).
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;
  const COLX = [130, 590];

  PW.scene('kept', (world, params, { stage }) => {
    const length = 7;
    const N = Math.max(3, Math.min(5, params.count ?? 4, world.N));
    const MERGE = 2.2;
    const ALL = 5.0;
    const STEP = 150;
    const GX = 590 - ((N - 1) * 172) / 2 + 70;
    const GY = 1150 - ((N - 1) * STEP) / 2;
    const cell = (r, c) => ({ x: GX + c * 172, y: GY + r * STEP });
    const born = (r, c) => MERGE + 0.85 + (r + c) * 0.13;
    const pills = [0, 1].map((side) =>
      Array.from({ length: N }, (_, i) => kit.chip(stage, side, world.PROGRAMS[side][i][0], 'overflow:hidden')),
    );
    const heads = ['You, on your own', 'Your partner, on their own'].map((text, side) => {
      const el = h('div.abs.muted', {
        text,
        style: `left:${COLX[side] - 30}px;width:420px;text-align:center;font-size:34px;font-weight:600`,
      });
      stage.append(el);
      return el;
    });
    const marks = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) marks.push({ r, c, pair: kit.pair(stage, 84) });
    const after = kit.line(stage, params.after ?? `All ${N * N} can go on your list.`);

    return {
      length,
      moments: { merge: MERGE, all: ALL },
      frame: [520, 1680],
      title: { word: 'Nothing lost', sub: 'Every outcome you would rank alone is still there.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const toGrid = p(lt, MERGE, 0.9);
        pills.forEach((list, side) =>
          list.forEach((el, i) => {
            const inn = p(lt, 0.3 + i * 0.07 + side * 0.12, 0.45, E.outBack);
            // Yours become the rows of the grid, your partner's the columns.
            const to = side ? { x: cell(0, i).x - 78, y: GY - 190, w: 156 } : { x: 50, y: cell(i, 0).y - 40, w: 240 };
            el.style.width = `${lerp(360, to.w, toGrid).toFixed(1)}px`;
            el.style.height = `${lerp(76, 80, toGrid).toFixed(1)}px`;
            el.style.fontSize = `${lerp(34, side ? 25 : 32, toGrid).toFixed(1)}px`;
            put(
              el,
              lerp(COLX[side], to.x, toGrid),
              lerp(650 + i * 100, to.y, toGrid),
              clamp(inn * 2) * out,
              lerp(0.7, 1, inn),
            );
          }),
        );
        heads.forEach((el) => put(el, 0, 574, p(lt, 0.25, 0.4) * (1 - p(lt, MERGE - 0.1, 0.3)) * out));
        marks.forEach(({ r, c, pair }) => {
          const u = p(lt, born(r, c), 0.5, E.out);
          const bump = 1 + 0.16 * Math.sin(clamp((lt - ALL - (r + c) * 0.06) / 0.4) * Math.PI);
          const at = cell(r, c);
          pair.at(at.x, at.y, lerp(1.7, 0.5, u), clamp(u * 3) * out, lerp(0.5, 1, u) * bump);
        });
        const u = p(lt, ALL, 0.4, E.out);
        put(after, 0, 1570 + lerp(24, 0, u), u * out);
      },
      // A pop per pill, a swing into the grid, a rising pop per diagonal and a closing note.
      sounds(cue) {
        pills.forEach((list, side) =>
          list.forEach((el, i) =>
            cue(0.3 + i * 0.07 + side * 0.12, 'pop', penta(3 + i) * (side ? 0.75 : 1), 0.2, { pan: side ? 0.4 : -0.4 }),
          ),
        );
        cue(MERGE - 0.05, 'whoosh', 400, 0.26, { f2: 1600, dur: 0.9 });
        for (let d = 0; d <= 2 * (N - 1); d++) cue(born(0, d) + 0.3, 'pop', penta(2 + d), 0.2);
        cue(ALL, 'note', penta(9), 0.4, { tau: 0.7 });
        cue(ALL + 0.07, 'note', penta(12), 0.34, { tau: 0.8 });
      },
    };
  });
})();
