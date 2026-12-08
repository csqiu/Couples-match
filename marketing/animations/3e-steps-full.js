// Steps 3E: the long version of 3B/3D, 30 seconds with 12 programs each. Pills get
// ranked, cross into a 12 x 12 grid of pairs (each pair is the two-circle mark), wait in
// list order while only the comparisons that matter are asked, three answers get caught
// in a loop, the pairs line up as the finished list, and the top pair becomes the logo.
// window.OPT.stretch plays the whole thing that many times slower (3f-steps-minute.html: 2).
(() => {
  const { h, svg, look, logo, put, p, E, clamp, lerp, rng, win, penta } = PW;
  const stage = document.getElementById('stage');
  look(stage, 'tech', 'sageplum');
  stage.classList.add('wash');
  const rand = rng(9);
  const N = 12;
  const STRETCH = (window.OPT && window.OPT.stretch) || 1;
  // OPT.warp retimes the scenes one by one (see PW.warp), for example to follow a voice-over.
  const WARP = window.OPT && window.OPT.warp ? PW.warp(window.OPT.warp) : null;
  const T = { pair: 5, ask: 10, loop: 18.3, list: 22, end: 25.6 };

  // Programs, in each partner's final rank order, with rough coordinates so the
  // distances between them are believable.
  const PROGRAMS = [
    [
      ['UCSF', 37.76, -122.46],
      ['Penn', 39.95, -75.19],
      ['Duke', 36.0, -78.94],
      ['Emory', 33.79, -84.32],
      ['Stanford', 37.43, -122.17],
      ['Michigan', 42.28, -83.73],
      ['UCLA', 34.07, -118.44],
      ['Yale', 41.3, -72.93],
      ['Mayo', 44.02, -92.47],
      ['NYU', 40.74, -73.97],
      ['Utah', 40.77, -111.84],
      ['Iowa', 41.66, -91.55],
    ],
    [
      ['UNC', 35.9, -79.05],
      ['JHU', 39.3, -76.59],
      ['BWH', 42.34, -71.11],
      ['UW', 47.65, -122.31],
      ['Columbia', 40.84, -73.94],
      ['Vanderbilt', 36.14, -86.8],
      ['Cornell', 40.76, -73.95],
      ['Baylor', 29.71, -95.4],
      ['OHSU', 45.5, -122.69],
      ['Pitt', 40.44, -79.96],
      ['Rush', 41.87, -87.67],
      ['Tufts', 42.35, -71.06],
    ],
  ];
  const miles = (r, c) => {
    const [, la1, lo1] = PROGRAMS[0][r];
    const [, la2, lo2] = PROGRAMS[1][c];
    const rad = Math.PI / 180;
    const a =
      Math.sin(((la2 - la1) * rad) / 2) ** 2 +
      Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(((lo2 - lo1) * rad) / 2) ** 2;
    return 3959 * 2 * Math.asin(Math.sqrt(a));
  };
  const bandOf = (mi) => (mi <= 40 ? 'commutable' : mi <= 400 ? 'drivable' : 'apart');
  const milesText = (mi) =>
    `${(mi < 100 ? Math.round(mi) : mi < 1000 ? Math.round(mi / 10) * 10 : Math.round(mi / 50) * 50).toLocaleString('en-US')} mi`;
  const PENALTY = { commutable: 0, drivable: 1, apart: 2.5 };

  // Step titles ----------------------------------------------------------------
  const steps = [
    ['Rank', 'Each of you ranks your own programs.', 0, T.pair],
    ['Pair up', 'Every program with every program.', T.pair, T.ask],
    ['This or that', 'It asks only the comparisons that matter most.', T.ask, T.loop],
    ['Untangle', 'Answers that go in a circle get caught.', T.loop, T.list],
    ['Your list', 'Every pair, in your true order.', T.list, T.end],
  ].map(([word, sub, a, b], i) => {
    const title = h(
      'div.abs',
      { style: 'left:0;width:1080px;display:flex;justify-content:center;align-items:center;gap:28px' },
      [
        h('span.mono', {
          text: i < 4 ? i + 1 : '✓',
          style:
            'width:92px;height:92px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:50px;font-weight:600;display:flex;align-items:center;justify-content:center',
        }),
        h('span.display', { text: word, style: 'font-size:112px;font-weight:700' }),
      ],
    );
    const cap = h('div.caption.muted', { text: sub, style: 'top:330px;font-size:46px;font-weight:500' });
    stage.append(title, cap);
    return { title, cap, a, b };
  });

  // Program pills ----------------------------------------------------------------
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
  /** Where the pill that started in `slot` is at time t, and how far through a drag it is. */
  const slotAt = (side, slot, t) => {
    let lift = 0;
    for (const d of DRAGS[side]) {
      if (slot === d.from) {
        const u = p(t, d.at, DRAG, E.inOut);
        slot = lerp(d.from, d.to, u);
        lift = Math.sin(u * Math.PI);
      } else if (slot >= d.to && slot < d.from) slot += p(t, d.at + 0.3, 0.25, E.inOut);
    }
    return { slot, lift };
  };
  const COLX = [130, 590];
  const ROWY = (i) => 520 + i * 86;
  const GX = 228;
  const GY = 760;
  const STEP = 66;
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
      return { el, label, side, i, start, jx: (rand() - 0.5) * 180, jy: (rand() - 0.5) * 90, jr: (rand() - 0.5) * 24 };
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

  // Pair tokens: two circles each ----------------------------------------------
  const tokens = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const a = h('i.abs', {
        style:
          'width:100px;height:100px;margin:-50px 0 0 -50px;border-radius:50%;background:var(--partner-1);mix-blend-mode:multiply',
      });
      const b = h('i.abs', {
        style:
          'width:100px;height:100px;margin:-50px 0 0 -50px;border-radius:50%;background:var(--partner-2);mix-blend-mode:multiply',
      });
      const mi = miles(r, c);
      tokens.push({
        a,
        b,
        r,
        c,
        k: r * N + c,
        gx: GX + c * STEP + STEP / 2,
        gy: GY + r * STEP + STEP / 2,
        mi,
        band: bandOf(mi),
      });
    }
  const tok = (r, c) => tokens[r * N + c];
  const count = h('div.abs.display', { style: 'left:0;width:1080px;text-align:center;font-size:96px;font-weight:700' });
  stage.append(count);

  // The pairs wait in list order. At first that is rank alone; each answer teaches it
  // how much distance matters, and a lot of rows move at once.
  const orderFor = (w) =>
    tokens
      .map((K) => ({ k: K.k, score: K.r + K.c + w * PENALTY[K.band] }))
      .sort((x, y) => x.score - y.score || x.k - y.k)
      .map((x) => x.k);
  const ORDERS = [orderFor(0), orderFor(1.5), orderFor(3)];
  const FINAL = ORDERS[2];
  const rankIn = ORDERS.map((order) => {
    const at = [];
    order.forEach((k, slot) => (at[k] = slot));
    return at;
  });
  const COLS = 18;
  const poolXY = (slot) => ({ x: 81 + (slot % COLS) * 54, y: 1436 + Math.floor(slot / COLS) * 54 });
  const QA = [
    { opts: [tok(0, 1), tok(2, 0)], pick: 1, at: T.ask + 2.3 },
    { opts: [tok(1, 2), tok(3, 1)], pick: 0, at: T.ask + 5.3 },
  ];
  const REORDER = QA.map((q) => q.at + 2.45);
  const poolAt = (k, t) => {
    const a = poolXY(rankIn[0][k]);
    const b = poolXY(rankIn[1][k]);
    const c = poolXY(rankIn[2][k]);
    // Rows nearer the top settle first, so the change ripples down the list.
    const u1 = p(t, REORDER[0] + rankIn[1][k] * 0.002, 0.6, E.inOut);
    const u2 = p(t, REORDER[1] + rankIn[2][k] * 0.002, 0.6, E.inOut);
    return { x: lerp(lerp(a.x, b.x, u1), c.x, u2), y: lerp(lerp(a.y, b.y, u1), c.y, u2) };
  };
  const LOOP = [FINAL[4], FINAL[5], FINAL[3]].map((k) => tokens[k]);

  // "This or that": the stat, the two options, and the rings that pick them out.
  const COMPARISONS = (N * N * (N * N - 1)) / 2;
  const statNum = h('div.display', { style: 'font-size:150px;font-weight:700;line-height:1' });
  const stat = h('div.abs', { style: 'left:0;width:1080px;text-align:center' }, [
    h('div.muted', {
      text: `${N * N} pairs could be compared`,
      style: 'font-size:44px;font-weight:600;margin-bottom:18px',
    }),
    statNum,
    h('div.muted', { text: 'different ways.', style: 'font-size:44px;font-weight:600;margin-top:14px' }),
  ]);
  const statNote = h('div.abs.display', {
    text: 'You answer only the ones that matter.',
    style: 'left:0;width:1080px;text-align:center;font-size:54px;font-weight:600',
  });
  stage.append(stat, statNote);
  const OPT = [
    { x: 540, y: 620 },
    { x: 540, y: 1090 },
  ];
  const GAPS = { commutable: 0.5, drivable: 1.15, apart: 2.1 };
  QA.forEach((q) => {
    q.cards = q.opts.map((K) => {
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
            text: `${PROGRAMS[0][K.r][0]} · ${PROGRAMS[1][K.c][0]}`,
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
                text: `${milesText(K.mi)} apart`,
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
  // Tokens sit above the cards.
  tokens.forEach((K) => stage.append(K.a, K.b));
  const rings = [0, 1].map(() => {
    const el = h('div.abs', {
      style: 'width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:5px solid var(--action)',
    });
    stage.append(el);
    return el;
  });

  // The loop.
  const art = svg('svg', { width: 1080, height: 1920, style: 'position:absolute;left:0;top:0' });
  art.innerHTML =
    '<defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>';
  const arrows = [0, 1, 2].map(() => {
    const el = svg('path', { fill: 'none', 'stroke-width': 9, 'stroke-linecap': 'round', 'marker-end': 'url(#ah)' });
    art.append(el);
    return el;
  });
  stage.append(art);
  const TRI = [
    { x: 540, y: 620 },
    { x: 800, y: 1050 },
    { x: 280, y: 1050 },
  ];
  const LINE = [
    { x: 540, y: 850 },
    { x: 540, y: 1100 },
    { x: 540, y: 600 },
  ];
  const badge = h('div.abs.pill.display', {
    style: 'left:0;width:1080px;justify-content:center;font-size:44px;font-weight:600',
  });
  stage.append(badge);

  // The finished list: the top pairs become rows, and the gap between a pair's circles
  // shows how far apart the two programs are.
  const SHOWN = 7;
  const ROW = (i) => 548 + i * 150;
  const LIST_GAP = { commutable: 0.5, drivable: 0.85, apart: 1.45 };
  const listRows = FINAL.slice(0, SHOWN).map((k, i) => {
    const K = tokens[k];
    const el = h(
      'div.abs.glass',
      {
        style:
          'left:70px;width:940px;height:126px;border-radius:40px;display:flex;align-items:center;font-size:42px;font-weight:600',
      },
      [
        h('span.mono', { text: i + 1, style: 'width:110px;text-align:center;font-size:40px;color:var(--plum-deep)' }),
        h('span', {
          style: 'margin-left:228px;flex:1',
          html: `<span class="c1">${PROGRAMS[0][K.r][0]}</span> · <span class="c2">${PROGRAMS[1][K.c][0]}</span>`,
        }),
        h('span.pill', {
          text: milesText(K.mi),
          style: `margin-right:28px;padding:10px 24px;font-size:30px;color:var(--band-${K.band});background:color-mix(in srgb, var(--band-${K.band}) 13%, transparent)`,
        }),
      ],
    );
    stage.insertBefore(el, tokens[0].a);
    return el;
  });
  const more = h('div.abs.muted', {
    text: `+ ${N * N - SHOWN} more pairs`,
    style: 'left:0;width:1080px;text-align:center;font-size:38px;font-weight:600',
  });
  stage.append(more);

  // The ending.
  const big = logo(130);
  const bigWrap = h('div.abs', { style: 'left:0;top:800px;width:1080px;display:flex;justify-content:center' }, big);
  const tag = h('div.display', {
    text: 'The smart way to couples match.',
    style: 'position:absolute;left:0;right:0;top:1030px;text-align:center;font-size:54px;font-weight:600',
  });
  const url = h(
    'div',
    { style: 'position:absolute;left:0;right:0;top:1190px;display:flex;justify-content:center' },
    h('span.pill.mono', {
      text: 'getpairwise.app',
      style:
        'padding:26px 56px;font-size:56px;font-weight:600;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-button)',
    }),
  );
  stage.append(bigWrap, tag, url);
  let markX = 0;

  // Sound cues, worked out from the same timings as the pictures.
  const sounds = [];
  const cue = (t, s, f, v, more = {}) => sounds.push({ t, s, f, v, ...more });
  // Rank: a pop per pill, a pick-up and a put-down for each drag.
  pills.forEach((list) =>
    list.forEach((P) =>
      cue(0.1 + P.start * 0.04 + P.side * 0.1, 'pop', penta(3 + P.start) * (P.side ? 0.75 : 1), 0.2, {
        pan: P.side ? 0.4 : -0.4,
      }),
    ),
  );
  cue(0.85, 'whoosh', 600, 0.16, { f2: 1500, dur: 0.6 });
  DRAGS.forEach((list, side) =>
    list.forEach((d) => {
      cue(d.at, 'tick', 1500, 0.22, { pan: side ? 0.4 : -0.4 });
      cue(d.at + DRAG * 0.95, 'wood', 420, 0.3, { pan: side ? 0.4 : -0.4 });
    }),
  );
  // Pair up: the lists swing into a grid, then a rising pop for each diagonal of pairs.
  cue(T.pair - 0.05, 'whoosh', 400, 0.3, { f2: 1700, dur: 0.9 });
  for (let d = 0; d <= 2 * (N - 1); d++)
    cue(T.pair + 1.0 + d * 0.11 + 0.4, 'pop', penta(d), 0.14 + 0.012 * Math.min(d + 1, 2 * N - 1 - d));
  cue(T.pair + 1.0 + 2 * (N - 1) * 0.11 + 0.75, 'note', penta(12), 0.4, { tau: 0.6 });
  // This or that: the count ticks up, the rings search and lock on, a chime for each
  // answer, and a riffle as the pairs reorder.
  cue(T.ask - 0.05, 'whoosh', 1500, 0.3, { f2: 350, dur: 0.8 });
  for (let k = 0; k < 14; k++) cue(T.ask + 0.6 + 0.9 * (1 - Math.pow(1 - k / 14, 2)), 'tick', 900 + k * 70, 0.2);
  cue(T.ask + 1.5, 'note', penta(9), 0.36, { tau: 0.5 });
  cue(T.ask + 1.6, 'pop', 440, 0.22);
  QA.forEach((q, qi) => {
    for (let hop = 0; hop < 7; hop++)
      cue(q.at + hop * 0.075, 'tick', 1700 + ((hop * 5) % 4) * 180, 0.13, { pan: hop % 2 ? 0.3 : -0.3 });
    cue(q.at + 0.56, 'note', penta(10), 0.3, { tau: 0.12 });
    cue(q.at + 0.66, 'note', penta(12), 0.3, { tau: 0.18 });
    cue(q.at + 0.7, 'whoosh', 500, 0.2, { f2: 1600, dur: 0.5 });
    cue(q.at + 1.85, 'note', penta(7 + qi), 0.5, { tau: 0.7 });
    cue(q.at + 1.9, 'note', penta(9 + qi), 0.4, { tau: 0.7 });
    cue(q.at + 2.4, 'whoosh', 1600, 0.18, { f2: 500, dur: 0.5 });
    for (let k = 0; k < 22; k++)
      cue(REORDER[qi] + 0.05 + k * 0.03 + (k % 3) * 0.006, 'wood', 500 + ((k * 91) % 500), 0.09 + (k % 4) * 0.015, {
        pan: ((k * 7) % 11) / 5.5 - 1,
      });
  });
  // Untangle: three notes that do not resolve, then two that do.
  cue(T.loop + 0.1, 'whoosh', 500, 0.2, { f2: 1500, dur: 0.6 });
  [261.63, 329.63, 369.99].forEach((f, i) => cue(T.loop + 0.7 + i * 0.25, 'note', f, 0.38, { tau: 0.5 }));
  cue(T.loop + 2.0, 'note', 392.0, 0.42, { tau: 0.6 });
  cue(T.loop + 2.12, 'note', 523.25, 0.46, { tau: 0.9 });
  cue(T.loop + 2.15, 'whoosh', 700, 0.14, { f2: 1400, dur: 0.6 });
  cue(T.loop + 3.1, 'whoosh', 1500, 0.16, { f2: 500, dur: 0.5 });
  // Your list: a run up the scale, one note per row.
  cue(T.list + 0.1, 'whoosh', 400, 0.22, { f2: 1500, dur: 0.8 });
  for (let i = 0; i < SHOWN; i++) cue(T.list + 0.5 + i * 0.07, 'note', penta(5 + i), 0.3, { tau: 0.25 });
  cue(T.list + 1.15, 'pop', 400, 0.16);
  // Ending: the top pair becomes the logo.
  cue(T.end, 'whoosh', 1500, 0.22, { f2: 400, dur: 0.9 });
  [0, 2, 3, 5].forEach((step, k) => cue(T.end + 0.9 + k * 0.045, 'note', penta(step), 0.5, { tau: 1.0 }));
  cue(T.end + 0.9, 'thud', 65, 0.3);
  cue(T.end + 1.45, 'pop', 520, 0.3);
  // Sounds move to their new times; they are never sped up or slowed down themselves.
  window.__sounds = sounds.map((c) => ({ ...c, t: WARP ? WARP.out(c.t) : c.t * STRETCH }));

  PW.run({
    duration: (window.OPT && window.OPT.duration) || (WARP ? WARP.duration : 30 * STRETCH),
    render(time) {
      const t = WARP ? WARP.src(time) : time / STRETCH;
      if (!markX) markX = 540 - big.offsetWidth / 2 + 130 * 0.75;
      steps.forEach((S) => {
        const o = win(t, S.a + 0.15, S.b + 0.05, 0.3);
        put(S.title, 0, 150 + lerp(30, 0, clamp((t - S.a - 0.15) / 0.3)), o);
        S.cap.style.opacity = o.toFixed(3);
      });

      // Pills: scattered, snap into columns, get dragged into order, then become the
      // grid's row and column headers.
      const toGrid = p(t, T.pair, 0.9, E.inOut);
      const gone = p(t, T.ask, 0.5);
      pills.forEach((list) =>
        list.forEach((P) => {
          const inn = p(t, 0.1 + P.start * 0.04 + P.side * 0.1, 0.45, E.outBack);
          const tidy = p(t, 0.9, 0.6, E.inOut);
          const { slot, lift } = slotAt(P.side, P.start, t);
          const lx = COLX[P.side] + (1 - tidy) * P.jx + lift * 50;
          const ly = ROWY(slot) + (1 - tidy) * P.jy;
          const gx = P.side ? GX + P.i * STEP + 5 : 56;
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
          put(el, COLX[side] - 66, ROWY(i) + 15, p(t, 1.4 + i * 0.04, 0.3) * (1 - p(t, T.pair, 0.3))),
        ),
      );
      heads.forEach((el, side) => put(el, COLX[side], 452, p(t, 0.3, 0.4) * (1 - p(t, T.pair, 0.3))));

      // Tokens.
      let made = 0;
      const endIn = p(t, T.end, 0.9, E.inOut);
      tokens.forEach((K) => {
        const born = T.pair + 1.0 + (K.r + K.c) * 0.11;
        const form = p(t, born, 0.55, E.out);
        if (t >= born + 0.3) made++;
        const toPool = p(t, T.ask + (K.r + K.c) * 0.012, 0.7, E.inOut);
        const pool = poolAt(K.k, t);
        let x = lerp(K.gx, pool.x, toPool);
        let y = lerp(K.gy, pool.y, toPool);
        let s = lerp(34, 30, toPool);
        let g = 0.5;
        let o = 1;
        let front = false;
        QA.forEach((q) => {
          const which = q.opts.indexOf(K);
          if (which < 0) return;
          const u = p(t, q.at + 0.7, 0.55, E.inOut) * (1 - p(t, q.at + 2.4, 0.5, E.inOut));
          x = lerp(x, OPT[which].x, u);
          y = lerp(y, OPT[which].y - 46, u);
          s = lerp(s, 150, u);
          g = lerp(g, GAPS[K.band], u);
          front = front || u > 0;
        });
        const li = LOOP.indexOf(K);
        if (li >= 0) {
          const u = p(t, T.loop + 0.1, 0.7, E.inOut) * (1 - p(t, T.loop + 3.1, 0.5, E.inOut));
          const line = p(t, T.loop + 2.15, 0.65, E.inOut);
          x = lerp(x, lerp(TRI[li].x, LINE[li].x, line), u);
          y = lerp(y, lerp(TRI[li].y, LINE[li].y, line), u);
          s = lerp(s, 130, u);
          K.at = { x, y };
          front = front || u > 0;
        }
        // The finished list: the top pairs take their rows, the rest step back.
        const rank = rankIn[2][K.k];
        const toList = p(t, T.list + 0.15 + Math.min(rank, SHOWN) * 0.05, 0.75, E.inOut);
        if (rank < SHOWN) {
          x = lerp(x, 272, toList);
          y = lerp(y, ROW(rank) + 63, toList);
          s = lerp(s, 70, toList);
          g = lerp(g, LIST_GAP[K.band], toList);
        } else o = 1 - p(t, T.list + 0.1, 0.5);
        // The ending: the top pair becomes the logo's mark, the rest fade.
        if (rank === 0) {
          x = lerp(x, markX, endIn);
          y = lerp(y, 865, endIn);
          s = lerp(s, 130, endIn);
          g = lerp(g, 0.5, endIn);
          o = 1 - p(t, T.end + 0.9, 0.15);
        } else o *= 1 - p(t, T.end, 0.5);
        // Before the pair forms, its circles are on their way from the two headers.
        const ax = lerp(134, x - (g * s) / 2, form);
        const ay = lerp(K.gy, y, form);
        const bx = lerp(K.gx, x + (g * s) / 2, form);
        const by = lerp(GY - 88, y, form);
        const z = front ? 4 : 2;
        K.a.style.zIndex = z;
        K.b.style.zIndex = z;
        put(K.a, ax, ay, clamp(form * 4) * o, (s / 100) * lerp(0.5, 1, form));
        put(K.b, bx, by, clamp(form * 4) * o, (s / 100) * lerp(0.5, 1, form));
      });
      count.textContent = `${made} pairs`;
      put(count, 0, 1600, p(t, T.pair + 1.0, 0.3) * (1 - p(t, T.ask - 0.1, 0.3)));

      // This or that: how many comparisons there could be, then only the ones asked.
      const statOn = win(t, T.ask + 0.6, T.ask + 2.35, 0.3);
      statNum.textContent = Math.round(COMPARISONS * p(t, T.ask + 0.6, 0.9, E.out)).toLocaleString('en-US');
      put(stat, 0, 600, statOn);
      put(statNote, 0, 1010 + lerp(24, 0, p(t, T.ask + 1.5, 0.3)), win(t, T.ask + 1.5, T.ask + 2.35, 0.3));
      let orO = 0;
      let movedO = 0;
      let ringO = 0;
      QA.forEach((q, qi) => {
        const lt = t - q.at;
        const u = p(lt, 0.8, 0.45, E.out) * (1 - p(lt, 2.35, 0.35));
        const picked = p(lt, 1.85, 0.2);
        orO = Math.max(orO, u);
        movedO = Math.max(movedO, win(t, REORDER[qi] - 0.05, REORDER[qi] + 1.5, 0.25));
        q.cards.forEach((C, i) => {
          const mine = i === q.pick;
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
        // The rings skip around the waiting pairs, then settle on the two worth asking.
        const scan = win(lt, 0, 0.85, 0.12);
        if (scan > 0) {
          ringO = scan;
          rings.forEach((el, i) => {
            const hop = Math.floor(lt / 0.075);
            const slot = lt < 0.55 ? (hop * (37 + i * 22) + i * 71 + qi * 13) % (N * N) : rankIn[qi][q.opts[i].k];
            const at = poolXY(slot);
            put(el, at.x, at.y, scan, lt < 0.55 ? 1 : 1 + Math.exp(-(lt - 0.55) * 12) * 0.5);
          });
        }
      });
      if (ringO <= 0) rings.forEach((el) => put(el, 0, 0, 0));
      put(or, 0, 866, orO);
      put(moved, 0, 1350, movedO);

      // The loop: three answers chase each other, then one flips and they line up.
      const loopOn = win(t, T.loop + 0.6, T.loop + 3.15, 0.25);
      const fixed = p(t, T.loop + 2.0, 0.25);
      arrows.forEach((el, i) => {
        const a = LOOP[i].at;
        const b = LOOP[(i + 1) % 3].at;
        if (!a || !b) return;
        const flip = i === 1;
        const from = flip && fixed > 0.5 ? b : a;
        const to = flip && fixed > 0.5 ? a : b;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const len = Math.hypot(dx, dy) || 1;
        const pad = 120;
        const draw = p(t, T.loop + 0.7 + i * 0.25, 0.35, E.out);
        const x1 = from.x + (dx / len) * pad;
        const y1 = from.y + (dy / len) * pad;
        const x2 = lerp(x1, to.x - (dx / len) * pad, draw);
        const y2 = lerp(y1, to.y - (dy / len) * pad, draw);
        el.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
        el.setAttribute('stroke', fixed > 0.5 ? '#3d6838' : '#865611');
        const hide = flip ? p(t, T.loop + 2.15, 0.3) : 0;
        el.style.opacity = (
          loopOn *
          (draw > 0 ? 1 : 0) *
          (1 - hide) *
          (flip && fixed > 0 && fixed < 1 ? Math.abs(1 - 2 * fixed) : 1)
        ).toFixed(3);
      });
      const ok = fixed > 0.5;
      badge.textContent = ok ? '✓ You decide which answer gives way' : 'A beats B beats C beats A?';
      badge.style.color = ok ? 'var(--band-together)' : 'var(--warn)';
      put(badge, 0, 1270, win(t, T.loop + 1.1, T.loop + 3.3, 0.25));

      // The list.
      listRows.forEach((el, i) => {
        const inn = p(t, T.list + 0.45 + i * 0.07, 0.45, E.out);
        put(el, 0, ROW(i) + (1 - inn) * 40, inn * (1 - p(t, T.end, 0.4)));
      });
      put(more, 0, 1630, p(t, T.list + 1.1, 0.4) * (1 - p(t, T.end, 0.4)));

      // Ending.
      const wordIn = p(t, T.end + 0.75, 0.5, E.out);
      bigWrap.style.opacity = p(t, T.end + 0.9, 0.15).toFixed(3);
      big.word.style.opacity = wordIn.toFixed(3);
      big.word.style.transform = `translateX(${lerp(-30, 0, wordIn).toFixed(1)}px)`;
      const tagIn = p(t, T.end + 1.0, 0.5, E.out);
      tag.style.opacity = tagIn.toFixed(3);
      const urlIn = p(t, T.end + 1.3, 0.6, E.out);
      url.style.opacity = urlIn.toFixed(3);
      url.style.transform = `translateY(${lerp(30, 0, urlIn).toFixed(1)}px)`;
    },
  });
})();
