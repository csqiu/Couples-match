// Scene "lists": two lists of program pills appear scattered, snap into columns and get
// dragged into rank order. If a grid scene follows, the pills become its headers.
// Parameters: none yet (the programs come from the storyboard's count and programs).
(() => {
  const { h, put, p, E, clamp, lerp, rng, penta } = PW;
  // Each list starts a little out of order; two drags per list fix it.
  const DRAGS = [
    [
      { from: 3, to: 1, at: 1.9 },
      { from: 9, to: 6, at: 3.1 },
    ],
    [
      { from: 1, to: 0, at: 2.5 },
      { from: 8, to: 5, at: 3.7 },
    ],
  ];
  const DRAG = 0.75;
  const COLX = [130, 590];
  const ROWY = (i) => 520 + i * 86;

  PW.scene('lists', (world, params, { stage }) => {
    const { N, PROGRAMS, GX, GY, STEP } = world;
    const length = 5;
    const rand = rng(9);
    const drags = DRAGS.map((list) => list.filter((d) => d.from < N));
    /** Where the pill that started in `slot` is at time t, and how far through a drag it is. */
    const slotAt = (side, slot, t) => {
      let lift = 0;
      for (const d of drags[side]) {
        if (slot === d.from) {
          const u = p(t, d.at, DRAG, E.inOut);
          slot = lerp(d.from, d.to, u);
          lift = Math.sin(u * Math.PI);
        } else if (slot >= d.to && slot < d.from) slot += p(t, d.at + 0.3, 0.25, E.inOut);
      }
      return { slot, lift };
    };
    const pills = [0, 1].map((side) =>
      Array.from({ length: N }, (_, start) => {
        const i = Math.round(slotAt(side, start, 99).slot);
        const label = h('span', { text: PROGRAMS[side][i][0], style: 'display:inline-block' });
        const el = h(
          `div.abs.pill.row${side + 1}.c${side + 1}`,
          { style: 'justify-content:center;box-shadow:var(--shadow-soft);overflow:hidden' },
          label,
        );
        stage.append(el);
        return {
          el,
          label,
          side,
          i,
          start,
          jx: (rand() - 0.5) * 180,
          jy: (rand() - 0.5) * 90,
          jr: (rand() - 0.5) * 24,
        };
      }),
    );
    const nums = [0, 1].map((side) =>
      Array.from({ length: N }, (_, i) => {
        const el = h(`div.abs.mono.c${side + 1}`, {
          text: i + 1,
          style: 'width:60px;text-align:center;font-size:32px;font-weight:600',
        });
        stage.append(el);
        return el;
      }),
    );
    const heads = ['You', 'Your partner'].map((text) => {
      const el = h('div.abs.muted', { text, style: 'width:360px;text-align:center;font-size:36px;font-weight:600' });
      stage.append(el);
      return el;
    });

    return {
      length,
      moments: { tidy: 1.9, ranked: 4.5 },
      frame: [440, 1570],
      title: { n: 1, word: 'Rank', sub: 'Each of you ranks your own programs.' },
      render(lt, t) {
        // With a grid scene the pills turn into its headers and leave when it ends;
        // otherwise they fade when this scene ends.
        const G = world.grid;
        const toGrid = G ? p(t, G.start, 0.9, E.inOut) : 0;
        const gone = G ? p(t, G.end, 0.5) : p(lt, length - 0.2, 0.4);
        pills.forEach((list) =>
          list.forEach((P) => {
            const inn = p(lt, 0.1 + P.start * 0.04 + P.side * 0.1, 0.45, E.outBack);
            const tidy = p(lt, 0.9, 0.6, E.inOut);
            const { slot, lift } = slotAt(P.side, P.start, lt);
            const lx = COLX[P.side] + (1 - tidy) * P.jx + lift * 50;
            const ly = ROWY(slot) + (1 - tidy) * P.jy;
            const gx = P.side ? GX + P.i * STEP + 5 : GX - 172;
            const gy = P.side ? GY - 166 : GY + P.i * STEP + 5;
            P.el.style.width = `${lerp(360, P.side ? 56 : 156, toGrid).toFixed(1)}px`;
            P.el.style.height = `${lerp(72, P.side ? 156 : 56, toGrid).toFixed(1)}px`;
            P.el.style.fontSize = `${lerp(34, 25, toGrid).toFixed(1)}px`;
            P.el.style.zIndex = lift > 0.05 ? 3 : 1;
            if (P.side) P.label.style.transform = `rotate(${(-90 * toGrid).toFixed(1)}deg)`;
            put(
              P.el,
              lerp(lx, gx, toGrid),
              lerp(ly, gy, toGrid),
              clamp(inn * 2) * (1 - gone),
              lerp(0.7, 1, inn) * (1 + lift * 0.06),
              (1 - tidy) * P.jr,
            );
          }),
        );
        nums.forEach((list, side) =>
          list.forEach((el, i) =>
            put(el, COLX[side] - 66, ROWY(i) + 15, p(lt, 1.4 + i * 0.04, 0.3) * (1 - p(lt, length, 0.3))),
          ),
        );
        heads.forEach((el, side) => put(el, COLX[side], 452, p(lt, 0.3, 0.4) * (1 - p(lt, length, 0.3))));
      },
      // A pop per pill, a pick-up and a put-down for each drag.
      sounds(cue) {
        pills.forEach((list) =>
          list.forEach((P) =>
            cue(0.1 + P.start * 0.04 + P.side * 0.1, 'pop', penta(3 + P.start) * (P.side ? 0.75 : 1), 0.2, {
              pan: P.side ? 0.4 : -0.4,
            }),
          ),
        );
        cue(0.85, 'whoosh', 600, 0.16, { f2: 1500, dur: 0.6 });
        drags.forEach((list, side) =>
          list.forEach((d) => {
            cue(d.at, 'tick', 1500, 0.22, { pan: side ? 0.4 : -0.4 });
            cue(d.at + DRAG * 0.95, 'wood', 420, 0.3, { pan: side ? 0.4 : -0.4 });
          }),
        );
      },
    };
  });
})();
