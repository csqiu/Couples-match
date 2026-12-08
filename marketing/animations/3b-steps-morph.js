// Steps 3B: one continuous shot. Program pills get ranked, cross into a grid of pairs
// (each pair is the two-circle mark), two pairs at a time come forward for "this or
// that", three get caught in a loop and straightened out, and the top pair becomes the logo.
// With window.OPT.list (3d-steps-list.html) the pairs first line up as the finished list.
(() => {
  const { h, svg, look, logo, put, p, E, clamp, lerp, rng, win } = PW;
  const stage = document.getElementById('stage');
  look(stage, 'tech', 'sageplum');
  stage.classList.add('wash');
  const rand = rng(9);
  const LIST = !!(window.OPT && window.OPT.list);
  const T = { pair: 3.2, ask: 6.6, loop: 10.4, list: 13.2, end: LIST ? 16.1 : 13.2 };

  // Step titles ----------------------------------------------------------------
  const steps = [
    ['Rank', 'Each of you ranks your own programs.', 0, T.pair],
    ['Pair up', 'Every program with every program.', T.pair, T.ask],
    ['This or that', 'Quick questions teach it what matters to you.', T.ask, T.loop],
    ['Untangle', 'Answers that go in a circle get caught.', T.loop, T.list],
    ...(LIST ? [['Your list', 'Every pair, in your true order.', T.list, T.end]] : []),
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
  const NAMES = [
    ['UCSF', 'Penn', 'Duke', 'Emory'],
    ['UNC', 'JHU', 'BWH', 'UW'],
  ];
  // Each pill's slot before and after the drag that puts the list in order.
  const SLOT0 = [
    [0, 2, 1, 3],
    [1, 0, 2, 3],
  ];
  const COLX = [130, 590];
  const ROWY = (i) => 640 + i * 132;
  const GX = 300;
  const GY = 700;
  const STEP = 170;
  const pills = NAMES.map((list, side) =>
    list.map((name, i) => {
      const label = h('span', { text: name });
      const el = h(
        `div.abs.pill.row${side + 1}.c${side + 1}`,
        { style: 'justify-content:center;font-size:40px;box-shadow:var(--shadow-soft);overflow:hidden' },
        label,
      );
      stage.append(el);
      // After the swap the pill sits at slot i (the arrays are written in final order).
      return {
        el,
        side,
        i,
        from: SLOT0[side][i],
        jx: (rand() - 0.5) * 200,
        jy: (rand() - 0.5) * 160,
        jr: (rand() - 0.5) * 30,
      };
    }),
  );
  const nums = [0, 1].map((side) =>
    [0, 1, 2, 3].map((i) => {
      const el = h(`div.abs.mono.c${side + 1}`, {
        text: i + 1,
        style: 'width:60px;text-align:center;font-size:38px;font-weight:600',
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
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      const a = h('i.abs', {
        style:
          'width:100px;height:100px;margin:-50px 0 0 -50px;border-radius:50%;background:var(--partner-1);mix-blend-mode:multiply',
      });
      const b = h('i.abs', {
        style:
          'width:100px;height:100px;margin:-50px 0 0 -50px;border-radius:50%;background:var(--partner-2);mix-blend-mode:multiply',
      });
      stage.append(a, b);
      tokens.push({ a, b, r, c, k: r * 4 + c, gx: GX + c * STEP + 75, gy: GY + r * STEP + 75 });
    }
  const tok = (r, c) => tokens[r * 4 + c];
  const count = h('div.abs.display', { style: 'left:0;width:1080px;text-align:center;font-size:96px;font-weight:700' });
  stage.append(count);

  // The pool the pairs wait in, in list order. The order changes after each answer.
  const ORD0 = tokens.map((t) => t.k).sort((x, y) => tokens[x].r + tokens[x].c - (tokens[y].r + tokens[y].c) || x - y);
  const moveUp = (order, k, to) => {
    const next = order.filter((x) => x !== k);
    next.splice(to, 0, k);
    return next;
  };
  const QA = [
    {
      top: tok(0, 1),
      bottom: tok(2, 0),
      pick: 1,
      at: T.ask + 0.5,
      gaps: [2.1, 0.5],
      labels: [
        ['UCSF · JHU', 'Your #1 · their #2', '2,450 mi apart', 'apart'],
        ['Duke · UNC', 'Your #3 · their #1', '11 mi apart', 'commutable'],
      ],
    },
    {
      top: tok(1, 2),
      bottom: tok(3, 1),
      pick: 0,
      at: T.ask + 2.15,
      gaps: [1.15, 2.1],
      labels: [
        ['Penn · BWH', 'Your #2 · their #3', '270 mi apart', 'drivable'],
        ['Emory · JHU', 'Your #4 · their #2', '580 mi apart', 'apart'],
      ],
    },
  ];
  const ORD1 = moveUp(ORD0, QA[0].bottom.k, 0);
  const ORD2 = moveUp(ORD1, QA[1].top.k, 2);
  const LOOP = [tok(0, 0), tok(1, 1), tok(0, 2)];
  const ORD3 = moveUp(moveUp(moveUp(ORD2, LOOP[2].k, 1), LOOP[0].k, 2), LOOP[1].k, 3);
  const poolXY = (slot) => ({ x: 148 + (slot % 8) * 112, y: 1620 + Math.floor(slot / 8) * 120 });
  const poolAt = (k, t) => {
    const s0 = ORD0.indexOf(k);
    const s1 = ORD1.indexOf(k);
    const s2 = ORD2.indexOf(k);
    const s3 = ORD3.indexOf(k);
    const u1 = p(t, QA[0].at + 1.45, 0.5);
    const u2 = p(t, QA[1].at + 1.45, 0.5);
    const u3 = p(t, T.loop + 2.3, 0.5);
    const a = poolXY(s0);
    const b = poolXY(s1);
    const c = poolXY(s2);
    const d = poolXY(s3);
    return { x: lerp(lerp(lerp(a.x, b.x, u1), c.x, u2), d.x, u3), y: lerp(lerp(lerp(a.y, b.y, u1), c.y, u2), d.y, u3) };
  };

  // Labels for the two options on screen.
  const OPT = [
    { x: 540, y: 640 },
    { x: 540, y: 1170 },
  ];
  QA.forEach((q) => {
    q.cards = q.labels.map(([name, sub, dist, band]) => {
      const check = h('span', {
        text: '✓',
        style:
          'position:absolute;right:30px;top:30px;width:72px;height:72px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:42px;display:flex;align-items:center;justify-content:center',
      });
      const el = h(
        'div.abs.glass',
        {
          style:
            'width:860px;height:400px;margin:-150px 0 0 -430px;border-radius:48px;border:4px solid var(--glass-border)',
        },
        [
          h('div.display', {
            text: name,
            style: 'position:absolute;left:0;right:0;top:238px;text-align:center;font-size:52px;font-weight:700',
          }),
          h(
            'div',
            {
              style:
                'position:absolute;left:0;right:0;top:312px;display:flex;justify-content:center;align-items:center;gap:20px;font-size:30px',
            },
            [
              h('span.muted', { text: sub }),
              h('span.pill', {
                text: dist,
                style: `padding:8px 22px;color:var(--band-${band});background:color-mix(in srgb, var(--band-${band}) 13%, transparent)`,
              }),
            ],
          ),
          check,
        ],
      );
      stage.insertBefore(el, tokens[0].a);
      return { el, check };
    });
  });
  const or = h('div.abs.display.muted', {
    text: 'or',
    style: 'left:0;width:1080px;text-align:center;font-size:44px;font-weight:600',
  });
  stage.append(or);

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
    { x: 540, y: 640 },
    { x: 800, y: 1090 },
    { x: 280, y: 1090 },
  ];
  const LINE = [
    { x: 540, y: 890 },
    { x: 540, y: 1150 },
    { x: 540, y: 630 },
  ];
  const badge = h('div.abs.pill.display', {
    style: 'left:0;width:1080px;justify-content:center;font-size:44px;font-weight:600',
  });
  stage.append(badge);

  // The finished list: the top pairs become rows, and the gap between a pair's circles
  // shows how far apart the two programs are.
  const SHOWN = 7;
  const ROW = (i) => 548 + i * 150;
  const MILES = {
    '2,0': ['11 mi', 'commutable'],
    '0,2': ['2,700 mi', 'apart'],
    '0,0': ['2,400 mi', 'apart'],
    '1,1': ['90 mi', 'drivable'],
    '1,2': ['270 mi', 'drivable'],
    '0,1': ['2,450 mi', 'apart'],
    '1,0': ['370 mi', 'drivable'],
  };
  const GAP = { commutable: 0.5, drivable: 0.85, apart: 1.45 };
  const listRows = LIST
    ? ORD3.slice(0, SHOWN).map((k, i) => {
        const K = tokens[k];
        const [dist, band] = MILES[`${K.r},${K.c}`];
        K.listGap = GAP[band];
        const el = h(
          'div.abs.glass',
          {
            style:
              'left:70px;width:940px;height:126px;border-radius:40px;display:flex;align-items:center;font-size:42px;font-weight:600',
          },
          [
            h('span.mono', {
              text: i + 1,
              style: 'width:110px;text-align:center;font-size:40px;color:var(--plum-deep)',
            }),
            h('span', {
              style: 'margin-left:228px;flex:1',
              html: `<span class="c1">${NAMES[0][K.r]}</span> · <span class="c2">${NAMES[1][K.c]}</span>`,
            }),
            h('span.pill', {
              text: dist,
              style: `margin-right:28px;padding:10px 24px;font-size:30px;color:var(--band-${band});background:color-mix(in srgb, var(--band-${band}) 13%, transparent)`,
            }),
          ],
        );
        stage.insertBefore(el, tokens[0].a);
        return el;
      })
    : [];
  const more = h('div.abs.muted', {
    text: `+ ${16 - SHOWN} more pairs`,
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
  const url = h('div.mono.muted', {
    text: 'getpairwise.app',
    style: 'position:absolute;left:0;right:0;top:1700px;text-align:center;font-size:34px',
  });
  stage.append(bigWrap, tag, url);
  let markX = 0;

  PW.run({
    duration: T.end + 1.8,
    render(t) {
      if (!markX) markX = 540 - big.offsetWidth / 2 + 130 * 0.75;
      steps.forEach((S) => {
        const o = win(t, S.a + 0.15, S.b + 0.05, 0.3);
        put(S.title, 0, 150 + lerp(30, 0, clamp((t - S.a - 0.15) / 0.3)), o);
        S.cap.style.opacity = o.toFixed(3);
      });

      // Pills: scattered, snap into columns, one swap each, then become grid headers.
      const toGrid = p(t, T.pair, 0.8, E.inOut);
      const gone = p(t, T.ask, 0.5);
      pills.forEach((list) =>
        list.forEach((P) => {
          const inn = p(t, 0.1 + P.from * 0.07 + P.side * 0.1, 0.45, E.outBack);
          const tidy = p(t, 0.75, 0.6, E.inOut);
          // The pill moving up is dragged; the one it passes drops into the gap.
          const dragged = P.from > P.i;
          const swap = dragged ? p(t, 1.55 + P.side * 0.45, 0.7, E.inOut) : p(t, 1.85 + P.side * 0.45, 0.25, E.inOut);
          const moving = dragged ? Math.sin(swap * Math.PI) : 0;
          const lx = COLX[P.side] + (1 - tidy) * P.jx + moving * 50;
          const ly = ROWY(lerp(P.from, P.i, swap)) + (1 - tidy) * P.jy;
          const gx = P.side ? GX + P.i * STEP : 60;
          const gy = P.side ? GY - 126 : GY + P.i * STEP + 21;
          const w = lerp(360, P.side ? 150 : 210, toGrid);
          const hh = lerp(100, 108, toGrid);
          P.el.style.width = `${w.toFixed(1)}px`;
          P.el.style.height = `${hh.toFixed(1)}px`;
          P.el.style.fontSize = `${lerp(40, 34, toGrid).toFixed(1)}px`;
          P.el.style.zIndex = moving > 0.05 ? 3 : 1;
          put(
            P.el,
            lerp(lx, gx, toGrid),
            lerp(ly, gy, toGrid),
            clamp(inn * 2) * (1 - gone),
            lerp(0.7, 1, inn) * (1 + moving * 0.06),
            (1 - tidy) * P.jr,
          );
        }),
      );
      nums.forEach((list, side) =>
        list.forEach((el, i) =>
          put(el, COLX[side] - 66, ROWY(i) + 26, p(t, 1.2 + i * 0.06, 0.3) * (1 - p(t, T.pair, 0.3))),
        ),
      );
      heads.forEach((el, side) => put(el, COLX[side], 560, p(t, 0.3, 0.4) * (1 - p(t, T.pair, 0.3))));

      // Tokens.
      let made = 0;
      const endIn = p(t, T.end, 0.9, E.inOut);
      tokens.forEach((K) => {
        const born = T.pair + 0.85 + (K.r + K.c) * 0.13;
        const form = p(t, born, 0.55, E.out);
        if (t >= born + 0.3) made++;
        const toPool = p(t, T.ask + (K.r + K.c) * 0.03, 0.6, E.inOut);
        const pool = poolAt(K.k, t);
        let x = lerp(K.gx, pool.x, toPool);
        let y = lerp(K.gy, pool.y, toPool);
        let s = lerp(74, 56, toPool);
        let g = 0.5;
        let o = 1;
        QA.forEach((q) => {
          const which = K === q.top ? 0 : K === q.bottom ? 1 : -1;
          if (which < 0) return;
          const u = p(t, q.at, 0.55, E.inOut) * (1 - p(t, q.at + 1.4, 0.5, E.inOut));
          x = lerp(x, OPT[which].x, u);
          y = lerp(y, OPT[which].y - 40, u);
          s = lerp(s, 150, u);
          g = lerp(g, q.gaps[which], u);
        });
        const li = LOOP.indexOf(K);
        if (li >= 0) {
          const u = p(t, T.loop + 0.1, 0.6, E.inOut) * (1 - p(t, T.loop + 2.3, 0.45, E.inOut));
          const line = p(t, T.loop + 1.55, 0.55, E.inOut);
          x = lerp(x, lerp(TRI[li].x, LINE[li].x, line), u);
          y = lerp(y, lerp(TRI[li].y, LINE[li].y, line), u);
          s = lerp(s, 130, u);
          K.at = { x, y };
        }
        // The finished list: the top pairs take their rows, the rest step back.
        let listed = 1;
        if (LIST) {
          const rank = ORD3.indexOf(K.k);
          const u = p(t, T.list + 0.15 + Math.min(rank, SHOWN) * 0.05, 0.75, E.inOut);
          if (rank < SHOWN) {
            x = lerp(x, 272, u);
            y = lerp(y, ROW(rank) + 63, u);
            s = lerp(s, 70, u);
            g = lerp(g, K.listGap, u);
          } else listed = 1 - p(t, T.list + 0.1, 0.5);
        }
        // The ending: the top pair becomes the logo's mark, the rest fade.
        if (K.k === ORD3[0]) {
          x = lerp(x, markX, endIn);
          y = lerp(y, 865, endIn);
          s = lerp(s, 130, endIn);
          g = lerp(g, 0.5, endIn);
          o = 1 - p(t, T.end + 0.9, 0.15);
        } else o = listed * (1 - p(t, T.end, 0.5));
        // Before the pair forms, its circles are on their way from the two pills.
        const ax = lerp(165, x - (g * s) / 2, form);
        const ay = lerp(K.gy, y, form);
        const bx = lerp(K.gx, x + (g * s) / 2, form);
        const by = lerp(GY - 72, y, form);
        put(K.a, ax, ay, clamp(form * 4) * o, (s / 100) * lerp(0.5, 1, form));
        put(K.b, bx, by, clamp(form * 4) * o, (s / 100) * lerp(0.5, 1, form));
      });
      count.textContent = `${made} pairs`;
      put(count, 0, 1440, p(t, T.pair + 0.9, 0.3) * (1 - p(t, T.ask - 0.1, 0.3)));

      // This or that.
      let orO = 0;
      QA.forEach((q) => {
        const u = p(t, q.at + 0.1, 0.45, E.out) * (1 - p(t, q.at + 1.35, 0.35));
        const picked = p(t, q.at + 0.95, 0.2);
        orO = Math.max(orO, u);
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
          C.check.style.transform = `scale(${(mine ? p(t, q.at + 0.95, 0.3, E.outBack) : 0).toFixed(3)})`;
        });
      });
      put(or, 0, 926, orO);

      // The loop: three answers chase each other, then one flips and they line up.
      const loopOn = win(t, T.loop + 0.5, T.loop + 2.35, 0.25);
      const fixed = p(t, T.loop + 1.4, 0.25);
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
        const draw = p(t, T.loop + 0.55 + i * 0.2, 0.3, E.out);
        const x1 = from.x + (dx / len) * pad;
        const y1 = from.y + (dy / len) * pad;
        const x2 = lerp(x1, to.x - (dx / len) * pad, draw);
        const y2 = lerp(y1, to.y - (dy / len) * pad, draw);
        el.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
        el.setAttribute('stroke', fixed > 0.5 ? '#3d6838' : '#865611');
        const hide = flip ? p(t, T.loop + 1.55, 0.3) : 0;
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
      put(badge, 0, 1330, win(t, T.loop + 0.9, T.loop + 2.5, 0.25));

      listRows.forEach((el, i) => {
        const inn = p(t, T.list + 0.45 + i * 0.07, 0.45, E.out);
        put(el, 0, ROW(i) + (1 - inn) * 40, inn * (1 - p(t, T.end, 0.4)));
      });
      put(more, 0, 1630, LIST ? p(t, T.list + 1.1, 0.4) * (1 - p(t, T.end, 0.4)) : 0);

      // Ending.
      const wordIn = p(t, T.end + 0.75, 0.5, E.out);
      bigWrap.style.opacity = p(t, T.end + 0.9, 0.15).toFixed(3);
      big.word.style.opacity = wordIn.toFixed(3);
      big.word.style.transform = `translateX(${lerp(-30, 0, wordIn).toFixed(1)}px)`;
      tag.style.opacity = p(t, T.end + 1.0, 0.5).toFixed(3);
      url.style.opacity = p(t, T.end + 1.2, 0.5).toFixed(3);
    },
  });
})();
