// Scene "this-or-that": rings search the waiting pairs and lock on two of them, the two
// come up as cards, one is picked, and the whole pool reorders.
// Parameters: options ([[yourRank, theirRank], [yourRank, theirRank]], counted from 0)
// and pick (0 or 1).
(() => {
  const { h, put, p, E, lerp, win, penta } = PW;
  const DEFAULTS = [
    {
      options: [
        [0, 1],
        [2, 0],
      ],
      pick: 1,
    },
    {
      options: [
        [1, 2],
        [3, 1],
      ],
      pick: 0,
    },
  ];
  const OPT = [
    { x: 540, y: 620 },
    { x: 540, y: 1090 },
  ];
  const GAPS = { commutable: 0.5, drivable: 1.15, apart: 2.1 };

  PW.scene('this-or-that', (world, params, { stage, start }) => {
    const { N } = world;
    const length = 3.0;
    world.showTokens();
    // Which question this is on the storyboard: it sets the default options and the pitch.
    const qi = (world.questions = (world.questions ?? -1) + 1);
    const preset = DEFAULTS[qi % DEFAULTS.length];
    const opts = (params.options || preset.options).map(([r, c]) => world.tok(r, c));
    const pick = params.pick ?? preset.pick;
    const REORDER = 2.45;
    const rankBefore = world.answer(start + REORDER);

    const cards = opts.map((K) => {
      const check = h('span', {
        text: '✓',
        style:
          'position:absolute;right:30px;top:30px;width:72px;height:72px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:42px;display:flex;align-items:center;justify-content:center',
      });
      const el = h(
        'div.abs.glass',
        {
          style:
            'width:860px;height:380px;margin:-150px 0 0 -430px;border-radius:48px;border:4px solid var(--glass-border)',
        },
        [
          h('div.display', {
            text: world.name(K),
            style: 'position:absolute;left:0;right:0;top:226px;text-align:center;font-size:52px;font-weight:700',
          }),
          h(
            'div',
            {
              style:
                'position:absolute;left:0;right:0;top:298px;display:flex;justify-content:center;align-items:center;gap:20px;font-size:30px',
            },
            [
              h('span.muted', { text: `Your #${K.r + 1} · their #${K.c + 1}` }),
              h('span.pill', {
                text: `${world.milesText(K.mi)} apart`,
                style: `padding:8px 22px;color:var(--band-${K.band});background:color-mix(in srgb, var(--band-${K.band}) 13%, transparent)`,
              }),
            ],
          ),
          check,
        ],
      );
      stage.append(el);
      return { el, check };
    });
    const or = h('div.abs.display.muted', {
      text: 'or',
      style: 'left:0;width:1080px;text-align:center;font-size:44px;font-weight:600',
    });
    const moved = h('div.abs.display', {
      text: 'One answer moves many pairs.',
      style: 'left:0;width:1080px;text-align:center;font-size:40px;font-weight:600;color:var(--accent)',
    });
    stage.append(or, moved);
    const rings = [0, 1].map(() => {
      const el = h('div.abs', {
        style: 'width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:5px solid var(--action)',
      });
      stage.append(el);
      return el;
    });

    return {
      length,
      cast: true,
      moments: { locked: 0.56, asked: 1.25, picked: 1.85, moved: REORDER },
      frame: world.poolFrame,
      title: { n: 3, word: 'This or that', sub: 'It asks only the comparisons that matter most.' },
      token(K, lt, st) {
        const which = opts.indexOf(K);
        if (which < 0) return;
        const u = p(lt, 0.7, 0.55, E.inOut) * (1 - p(lt, 2.4, 0.5, E.inOut));
        st.x = lerp(st.x, OPT[which].x, u);
        st.y = lerp(st.y, OPT[which].y - 46, u);
        st.s = lerp(st.s, 150, u);
        st.g = lerp(st.g, GAPS[K.band], u);
        st.front = st.front || u > 0;
      },
      render(lt) {
        const u = p(lt, 0.8, 0.45, E.out) * (1 - p(lt, 2.35, 0.35));
        const picked = p(lt, 1.85, 0.2);
        cards.forEach((C, i) => {
          const mine = i === pick;
          put(
            C.el,
            OPT[i].x,
            OPT[i].y,
            u * (mine ? 1 : lerp(1, 0.5, picked)),
            lerp(0.92, 1, u) * (mine ? 1 + 0.035 * picked : 1 - 0.03 * picked),
          );
          C.el.style.borderColor = mine && picked > 0.5 ? 'var(--action)' : 'var(--glass-border)';
          C.check.style.transform = `scale(${(mine ? p(lt, 1.85, 0.3, E.outBack) : 0).toFixed(3)})`;
        });
        put(or, 0, 866, u);
        put(moved, 0, 1350, win(lt, REORDER - 0.05, REORDER + 1.5, 0.25));
        // The rings skip around the waiting pairs, then settle on the two worth asking.
        const scan = win(lt, 0, 0.85, 0.12);
        rings.forEach((el, i) => {
          if (scan <= 0) return put(el, 0, 0, 0);
          const hop = Math.floor(lt / 0.075);
          const slot = lt < 0.55 ? (hop * (37 + i * 22) + i * 71 + qi * 13) % (N * N) : rankBefore[opts[i].k];
          const at = world.poolXY(slot);
          put(el, at.x, at.y, scan, lt < 0.55 ? 1 : 1 + Math.exp(-(lt - 0.55) * 12) * 0.5);
        });
      },
      // The rings search and lock on, a chime for the answer, and a riffle as the pairs reorder.
      sounds(cue) {
        for (let hop = 0; hop < 7; hop++)
          cue(hop * 0.075, 'tick', 1700 + ((hop * 5) % 4) * 180, 0.13, { pan: hop % 2 ? 0.3 : -0.3 });
        cue(0.56, 'note', penta(10), 0.3, { tau: 0.12 });
        cue(0.66, 'note', penta(12), 0.3, { tau: 0.18 });
        cue(0.7, 'whoosh', 500, 0.2, { f2: 1600, dur: 0.5 });
        cue(1.85, 'note', penta(7 + qi), 0.5, { tau: 0.7 });
        cue(1.9, 'note', penta(9 + qi), 0.4, { tau: 0.7 });
        cue(2.4, 'whoosh', 1600, 0.18, { f2: 500, dur: 0.5 });
        for (let k = 0; k < 22; k++)
          cue(REORDER + 0.05 + k * 0.03 + (k % 3) * 0.006, 'wood', 500 + ((k * 91) % 500), 0.09 + (k % 4) * 0.015, {
            pan: ((k * 7) % 11) / 5.5 - 1,
          });
      },
    };
  });
})();
