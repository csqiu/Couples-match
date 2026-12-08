// Steps 3A: the four steps as screens inside a phone: rank, every pair, this or that,
// conflicts, and the finished list.
(() => {
  const { h, svg, look, logo, put, p, E, clamp, lerp, win } = PW;
  const stage = document.getElementById('stage');
  look(stage, 'tech', 'sageplum');
  stage.classList.add('wash');
  const T = [0, 3.3, 6.6, 10.2, 13.0];
  const END = 15;
  const SW = 664;
  const SH = 1264;

  // Step chips above the phone.
  const STEPS = ['Rank', 'Pair', 'This or that', 'Conflicts'];
  const chips = STEPS.map((s, i) =>
    h('span.pill.display', { style: 'padding:16px 28px;font-size:38px;gap:12px;border:2px solid var(--border)' }, [
      h('span.mono', { text: i + 1, style: 'font-size:26px;opacity:.7' }),
      h('span', { text: s }),
    ]),
  );
  stage.append(
    h(
      'div',
      { style: 'position:absolute;left:0;right:0;top:96px;display:flex;justify-content:center;gap:14px' },
      chips,
    ),
  );

  // The phone.
  const screenEl = h(
    'div.look',
    { style: `position:absolute;left:18px;top:18px;width:${SW}px;height:${SH}px;border-radius:80px;overflow:hidden` },
    [
      h('i.blob', {
        style: 'width:600px;height:600px;left:-260px;top:-200px;background:var(--blob-1);filter:blur(80px);opacity:.5',
      }),
      h('i.blob', {
        style:
          'width:600px;height:600px;right:-260px;bottom:-200px;background:var(--blob-2);filter:blur(80px);opacity:.5',
      }),
      h('div', { style: 'position:absolute;left:36px;top:70px' }, logo(40)),
      h('div', { style: 'position:absolute;right:36px;top:64px;display:flex' }, [
        h('span', {
          text: 'Y',
          style:
            'width:52px;height:52px;border-radius:50%;background:var(--partner-1);color:#fff;font-weight:700;font-size:24px;display:flex;align-items:center;justify-content:center',
        }),
        h('span', {
          text: 'P',
          style:
            'width:52px;height:52px;border-radius:50%;background:var(--partner-2);color:#fff;font-weight:700;font-size:24px;display:flex;align-items:center;justify-content:center;margin-left:-12px;box-shadow:0 0 0 4px var(--bg)',
        }),
      ]),
    ],
  );
  const phone = h(
    'div',
    {
      style: `position:absolute;left:190px;top:220px;width:${SW + 36}px;height:${SH + 36}px;border-radius:98px;background:#17191b;box-shadow:0 60px 120px -40px rgba(20,25,20,.55)`,
    },
    screenEl,
  );
  stage.append(phone);

  const captions = [
    'Each of you ranks your own programs.',
    'Pairwise builds every possible pair.',
    'A few “this or that” questions teach it your trade-offs.',
    'It catches answers that contradict each other.',
    'Your list, in your true order.',
  ].map((text) => {
    const el = h('div.caption', { text, style: 'top:1580px;font-size:58px' });
    stage.append(el);
    return el;
  });
  const url = h('div.mono', {
    text: 'getpairwise.app',
    style: 'position:absolute;left:0;right:0;top:1790px;text-align:center;font-size:34px;color:var(--muted)',
  });
  stage.append(url);

  const touch = h('div.abs', {
    style:
      'width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;background:rgba(43,53,41,.22);border:3px solid rgba(43,53,41,.5);z-index:9',
  });
  screenEl.append(touch);
  /** Show the touch dot at x, y; press 0..1 shrinks it like a finger pressing. */
  const tap = (x, y, o, press = 0) => put(touch, x, y, o, lerp(1, 0.72, press));

  const scenes = [];
  const scene = (title, build) => {
    const root = h(
      'div.abs',
      { style: `width:${SW}px;height:${SH}px` },
      h('div.display', { text: title, style: 'position:absolute;left:36px;top:160px;font-size:52px;font-weight:700' }),
    );
    screenEl.append(root);
    scenes.push({ root, render: build(root) });
  };

  // 1. Rank ------------------------------------------------------------------
  scene('Rank your programs', (root) => {
    const names = ['UCSF', 'Stanford', 'Penn', 'Duke', 'Emory'];
    const tiers = ['A', 'B', 'B', 'A', 'C'];
    const Y0 = 270;
    const STEP = 124;
    const rows = names.map((n, i) => {
      const badge = h('span.display', {
        text: tiers[i],
        style: `width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700;color:#fff;background:var(--tier-${tiers[i].toLowerCase()})`,
      });
      const el = h(
        'div.abs.pill.row1',
        {
          style:
            'left:108px;width:520px;height:104px;padding:0 22px 0 34px;justify-content:space-between;font-size:38px;border-radius:30px;background:var(--surface)',
        },
        [h('span', { text: n }), badge],
      );
      const num = h('div.abs.mono.c1', {
        text: i + 1,
        style: 'left:36px;width:60px;text-align:center;font-size:36px;font-weight:600',
      });
      root.append(el, num);
      return { el, num, badge, i };
    });
    return (t) => {
      const d = p(t, 1.1, 0.9, E.inOut);
      const lifted = p(t, 0.85, 0.25) * (1 - p(t, 2.05, 0.25));
      const slot = [0, lerp(1, 2, p(t, 1.65, 0.3)), lerp(2, 3, p(t, 1.3, 0.3)), lerp(3, 1, d), 4];
      rows.forEach((R) => {
        const inn = p(t, 0.15 + R.i * 0.08, 0.4, E.out);
        const me = R.i === 3;
        put(R.el, lerp(60, 0, inn) + (me ? lifted * 14 : 0), Y0 + slot[R.i] * STEP, inn, me ? 1 + lifted * 0.05 : 1);
        R.el.style.boxShadow =
          me && lifted > 0 ? `0 ${30 * lifted}px ${50 * lifted}px -20px rgba(35,38,32,.5)` : 'var(--shadow-soft)';
        R.el.style.zIndex = me ? 3 : 1;
        put(R.num, 0, Y0 + R.i * STEP + 28, inn);
        const b = p(t, 2.3 + slot[R.i] * 0.09, 0.4, E.outBack);
        R.badge.style.transform = `scale(${b.toFixed(3)})`;
      });
      tap(520, Y0 + slot[3] * STEP + 56, lifted, lifted);
    };
  });

  // 2. Every pair ------------------------------------------------------------
  scene('Every possible pair', (root) => {
    const A = ['UCSF', 'Duke', 'Penn', 'Emory'];
    const B = ['JHU', 'UNC', 'BWH', 'UW'];
    const CELL = 108;
    const G = 12;
    const GX = 166;
    const GY = 400;
    const heads = [];
    A.forEach((n, i) => {
      const el = h('div.abs.pill.row1.c1', {
        text: n,
        style: `width:118px;height:${CELL}px;justify-content:center;font-size:28px;border-radius:26px`,
      });
      root.append(el);
      heads.push({ el, x: 36, y: GY + i * (CELL + G), i, side: 0 });
    });
    B.forEach((n, i) => {
      const el = h('div.abs.pill.row2.c2', {
        text: n,
        style: `width:${CELL}px;height:96px;justify-content:center;font-size:28px;border-radius:26px`,
      });
      root.append(el);
      heads.push({ el, x: GX + i * (CELL + G), y: GY - 108, i, side: 1 });
    });
    const cells = [];
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        const el = h(
          'div.abs',
          {
            style: `width:${CELL}px;height:${CELL}px;border-radius:26px;background:var(--surface);border:2px solid var(--border);display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow-soft)`,
          },
          logo(44, ''),
        );
        root.append(el);
        cells.push({ el, r, c });
      }
    const count = h('div.abs.display', {
      style: `left:0;width:${SW}px;text-align:center;font-size:76px;font-weight:700`,
    });
    const note = h('div.abs.muted', {
      text: 'plus “No Match” for either of you',
      style: `left:0;width:${SW}px;text-align:center;font-size:28px`,
    });
    root.append(count, note);
    return (t) => {
      heads.forEach((H) => {
        const inn = p(t, 0.3 + H.i * 0.07 + H.side * 0.25, 0.4, E.outBack);
        put(H.el, H.x, H.y, clamp(inn * 2), inn);
      });
      let n = 0;
      cells.forEach((C) => {
        const at = 1.0 + (C.r + C.c) * 0.16;
        const inn = p(t, at, 0.35, E.outBack);
        if (t >= at) n++;
        put(C.el, GX + C.c * (CELL + G), GY + C.r * (CELL + G), clamp(inn * 2), inn);
      });
      count.textContent = `${n} pairs`;
      put(count, 0, 930, p(t, 0.9, 0.3));
      put(note, 0, 1040, p(t, 2.2, 0.4));
      tap(0, 0, 0);
    };
  });

  // 3. This or that ----------------------------------------------------------
  scene('This or that?', (root) => {
    const Q = [
      [
        ['UCSF', 'JHU', 'Your #1 · their #1', '2,450 mi apart', 'apart'],
        ['Duke', 'UNC', 'Your #2 · their #4', '11 mi apart', 'commutable'],
        1,
      ],
      [
        ['Penn', 'BWH', 'Your #3 · their #2', '270 mi apart', 'drivable'],
        ['Emory', 'UW', 'Your #5 · their #3', '2,180 mi apart', 'apart'],
        0,
      ],
    ];
    const card = ([a, b, sub, dist, band]) => {
      const check = h('span', {
        text: '✓',
        style:
          'position:absolute;right:26px;top:22px;width:64px;height:64px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:38px;display:flex;align-items:center;justify-content:center',
      });
      const el = h(
        'div.abs.glass',
        {
          style:
            'left:36px;width:592px;height:300px;padding:34px 36px;border-radius:40px;border:4px solid var(--glass-border);background:var(--surface)',
        },
        [
          h('div.display', {
            style: 'font-size:54px;font-weight:700',
            html: `<span class="c1">${a}</span> <span class="muted">·</span> <span class="c2">${b}</span>`,
          }),
          h('div.muted', { text: sub, style: 'font-size:30px;margin-top:14px' }),
          h('span.pill', {
            text: dist,
            style: `display:inline-flex;margin-top:30px;padding:12px 26px;font-size:28px;color:var(--band-${band});background:color-mix(in srgb, var(--band-${band}) 13%, transparent)`,
          }),
          check,
        ],
      );
      root.append(el);
      return { el, check };
    };
    const qs = Q.map(([a, b, pick]) => ({ cards: [card(a), card(b)], pick }));
    const or = h('div.abs.display.muted', {
      text: 'or',
      style: `left:0;width:${SW}px;text-align:center;font-size:38px;font-weight:600`,
    });
    const bar = h('i', { style: 'display:block;height:100%;border-radius:9px;background:var(--partner-1)' });
    const meter = h('div.abs', { style: 'left:36px;width:592px' }, [
      h('div.muted', { text: 'Learning how much distance matters to you', style: 'font-size:26px;margin-bottom:14px' }),
      h('div', { style: 'height:18px;border-radius:9px;background:var(--surface-2);overflow:hidden' }, bar),
    ]);
    root.append(or, meter);
    const Y = [250, 640];
    const AT = [0, 1.75];
    return (t) => {
      let dot = [0, 0, 0, 0];
      qs.forEach((q, k) => {
        const lt = t - AT[k];
        const inn = k === 0 ? 1 : p(lt, 0, 0.45, E.out);
        const out = k === 0 ? p(lt, 1.75, 0.4, E.in) : 0;
        const picked = p(lt, 1.15, 0.2);
        q.cards.forEach((C, i) => {
          const mine = i === q.pick;
          put(C.el, (1 - inn) * 700 - out * 700, Y[i], 1, mine ? 1 + 0.03 * picked : 1 - 0.03 * picked);
          C.el.style.borderColor = mine && picked > 0.5 ? 'var(--action)' : 'var(--glass-border)';
          C.el.style.filter = !mine && picked > 0 ? `opacity(${lerp(1, 0.45, picked).toFixed(2)})` : 'none';
          C.check.style.transform = `scale(${(mine ? p(lt, 1.15, 0.3, E.outBack) : 0).toFixed(3)})`;
        });
        const o = win(lt, 0.6, 1.5, 0.2);
        if (o > 0) dot = [430, Y[q.pick] + 200, o, win(lt, 1.05, 1.35, 0.1)];
      });
      put(or, 0, 568, 1);
      put(meter, 0, 1010, 1);
      bar.style.width = `${(18 + 27 * p(t, 1.2, 0.5, E.out) + 27 * p(t, 2.95, 0.5, E.out)).toFixed(1)}%`;
      tap(...dot);
    };
  });

  // 4. Conflicts -------------------------------------------------------------
  scene('One conflict', (root) => {
    const P = [
      ['UCSF', 'JHU', 332, 330],
      ['Duke', 'UNC', 510, 700],
      ['Penn', 'BWH', 154, 700],
    ];
    const nodes = P.map(([a, b, x, y]) => {
      const el = h('div.abs.pill', {
        style:
          'width:236px;height:92px;margin:-46px 0 0 -118px;justify-content:center;font-size:32px;background:var(--surface);border:3px solid var(--border);box-shadow:var(--shadow-soft)',
        html: `<span class="c1">${a}</span>&nbsp;·&nbsp;<span class="c2">${b}</span>`,
      });
      const num = h('div.abs.mono', { style: 'font-size:38px;font-weight:600;color:var(--plum-deep)' });
      root.append(el, num);
      return { el, num, x, y };
    });
    const art = svg('svg', { width: SW, height: SH, style: 'position:absolute;left:0;top:0' });
    art.innerHTML =
      '<defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>';
    const arrows = [
      [0, 1],
      [1, 2],
      [2, 0],
    ].map(([a, b]) => {
      const el = svg('path', { fill: 'none', 'stroke-width': 7, 'stroke-linecap': 'round', 'marker-end': 'url(#ah)' });
      art.append(el);
      return { el, a, b };
    });
    root.prepend(art);
    const msg = h('div.abs', {
      style:
        'left:36px;width:592px;padding:26px 30px;border-radius:30px;font-size:30px;font-weight:600;text-align:center',
    });
    root.append(msg);
    const LIST_Y = [360, 500, 640];
    const ORDER = [1, 2, 0]; // node -> final slot: Penn·BWH, UCSF·JHU, Duke·UNC
    return (t) => {
      const fixed = p(t, 1.75, 0.3);
      const settle = p(t, 1.95, 0.6, E.inOut);
      const pos = nodes.map((Nd, i) => ({ x: lerp(Nd.x, 370, settle), y: lerp(Nd.y, LIST_Y[ORDER[i]], settle) }));
      nodes.forEach((Nd, i) => {
        const inn = p(t, 0.2 + i * 0.12, 0.4, E.outBack);
        put(Nd.el, pos[i].x, pos[i].y, clamp(inn * 2), inn);
        Nd.el.style.borderColor = fixed > 0.5 ? 'var(--band-together)' : t > 0.9 ? 'var(--warn)' : 'var(--border)';
        Nd.num.textContent = ORDER[i] + 1;
        put(Nd.num, 190, LIST_Y[ORDER[i]] - 24, p(t, 2.3, 0.3));
      });
      arrows.forEach((Ar, i) => {
        const a = pos[Ar.a];
        const b = pos[Ar.b];
        const draw = p(t, 0.6 + i * 0.25, 0.35, E.out);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        const ux = dx / len;
        const uy = dy / len;
        const pad = 92;
        const x1 = a.x + ux * pad;
        const y1 = a.y + uy * pad * 0.75;
        const x2 = lerp(x1, b.x - ux * pad, draw);
        const y2 = lerp(y1, b.y - uy * pad * 0.75, draw);
        Ar.el.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
        Ar.el.setAttribute('stroke', '#865611');
        Ar.el.style.opacity = (draw > 0 ? 1 : 0) * (1 - (i === 2 ? p(t, 1.6, 0.2) : p(t, 1.9, 0.3)));
      });
      const ok = t > 1.75;
      msg.textContent = ok ? '✓ Settled. The list updates.' : 'These three answers go in a circle.';
      msg.style.background = ok ? 'var(--accent-soft)' : 'var(--warn-soft)';
      msg.style.color = ok ? 'var(--band-together)' : 'var(--warn)';
      put(msg, 0, 850, p(t, 1.0, 0.3), 1 + 0.05 * (ok ? Math.exp(-(t - 1.75) * 8) : 0));
      const o = win(t, 1.2, 1.9, 0.2);
      tap(232, 505, o, win(t, 1.5, 1.8, 0.1));
    };
  });

  // 5. The list --------------------------------------------------------------
  scene('Your list', (root) => {
    const L = [
      ['Duke', 'UNC', '11 mi', 'commutable'],
      ['Penn', 'CHOP', 'Together', 'together'],
      ['UCSF', 'Stanford', '34 mi', 'commutable'],
      ['Penn', 'BWH', '270 mi', 'drivable'],
      ['UCSF', 'JHU', '2,450 mi', 'apart'],
      ['Emory', 'UW', '2,180 mi', 'apart'],
    ];
    const rows = L.map(([a, b, d, band], i) => {
      const el = h(
        'div.abs.pill',
        {
          style:
            'left:36px;width:592px;height:104px;padding:0 22px;gap:18px;font-size:36px;border-radius:30px;background:var(--surface);border:2px solid var(--border);box-shadow:var(--shadow-soft)',
        },
        [
          h('span.mono', { text: i + 1, style: 'width:44px;text-align:center;font-size:32px;color:var(--plum-deep)' }),
          h('span', { style: 'flex:1', html: `<span class="c1">${a}</span> · <span class="c2">${b}</span>` }),
          h('span.pill', {
            text: d,
            style: `padding:10px 22px;font-size:26px;color:var(--band-${band});background:color-mix(in srgb, var(--band-${band}) 13%, transparent)`,
          }),
        ],
      );
      root.append(el);
      return el;
    });
    return (t) => {
      rows.forEach((el, i) => {
        const inn = p(t, 0.3 + i * 0.09, 0.45, E.outBack);
        put(el, 0, 270 + i * 122 + (1 - inn) * 60, clamp(inn * 2));
      });
      tap(0, 0, 0);
    };
  });

  PW.run({
    duration: END,
    render(t) {
      let cur = 0;
      for (let i = 0; i < T.length; i++) if (t >= T[i]) cur = i;
      scenes.forEach((S, i) => {
        const inn = i === 0 ? 1 : p(t, T[i], 0.5, E.inOut);
        const out = i === T.length - 1 ? 0 : p(t, T[i + 1], 0.5, E.inOut);
        const on = inn > 0 && out < 1;
        S.root.style.display = on ? 'block' : 'none';
        if (on) S.root.style.transform = `translateX(${((1 - inn) * SW - out * SW).toFixed(1)}px)`;
      });
      scenes[cur].render(t - T[cur]);
      chips.forEach((c, i) => {
        const active = i === cur;
        const done = i < cur;
        c.style.background = active ? 'var(--action)' : done ? 'var(--accent-soft)' : 'var(--glass)';
        c.style.color = active ? 'var(--action-fg)' : done ? 'var(--accent)' : 'var(--muted)';
        c.style.borderColor = active ? 'var(--action)' : 'var(--border)';
      });
      captions.forEach((c, i) => {
        const a = T[i] + 0.2;
        const b = (T[i + 1] ?? 99) + 0.1;
        c.style.opacity = win(t, a, b, 0.3).toFixed(3);
        c.style.transform = `translateY(${lerp(24, 0, clamp((t - a) / 0.3)).toFixed(1)}px)`;
      });
      url.style.opacity = p(t, T[4] + 0.7, 0.5).toFixed(3);
      const intro = p(t, 0, 0.7, E.outQuint);
      phone.style.transform = `translateY(${lerp(80, 0, intro).toFixed(1)}px)`;
      phone.style.opacity = p(t, 0, 0.35).toFixed(3);
    },
  });
})();
