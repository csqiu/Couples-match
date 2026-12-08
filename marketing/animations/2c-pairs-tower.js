// Lists 2C: two lists of 15 become one stack of 225 pairs that grows until each pair is
// a sliver. Someone starts moving rows around, the stack sways, and it comes down.
// window.OPT.n sets the list length (2d-pairs-tower-12.html uses 12, so 144 pairs).
(() => {
  const { h, look, put, p, E, clamp, lerp, rng, win, penta } = PW;
  const stage = document.getElementById('stage');
  look(stage, 'tech', 'sageplum');
  stage.classList.add('wash');
  const N = (window.OPT && window.OPT.n) || 15;
  const TOTAL = N * N;
  const A = [
    'UCSF',
    'Stanford',
    'Penn',
    'Duke',
    'Michigan',
    'UCLA',
    'Emory',
    'Yale',
    'Mayo',
    'NYU',
    'Utah',
    'Iowa',
    'Brown',
    'UVA',
    'Colorado',
  ];
  const B = [
    'Hopkins',
    'Columbia',
    'Brigham',
    'UW',
    'Vanderbilt',
    'Cornell',
    'Baylor',
    'OHSU',
    'Pitt',
    'UNC',
    'Rush',
    'Tufts',
    'Dartmouth',
    'UAB',
    'Wash U',
  ];
  const rand = rng(3);
  const LW = 400;
  const LH = 62;
  const LSTEP = 72;
  const LX = [110, 570];
  const LY = 500;
  const BASE = 1810;
  const TALL = 1330;
  const BW = 560;

  const rows = [0, 1].map((side) =>
    Array.from({ length: N }, (_, i) => {
      const el = h(
        `div.abs.pill.row${side + 1}.c${side + 1}`,
        { style: `width:${LW}px;height:${LH}px;padding-left:6px` },
        [
          h('span.mono', { text: i + 1, style: 'width:58px;text-align:center;font-size:26px;flex-shrink:0' }),
          h('span', { text: (side ? B : A)[i], style: 'font-size:30px' }),
        ],
      );
      stage.append(el);
      return { el, i, side };
    }),
  );

  // The pairs in a plausible "best first" order: low rank sums first.
  const pairs = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) pairs.push({ r, c, key: r + c + rand() * 2.5 });
  pairs.sort((a, b) => a.key - b.key);
  const bars = pairs.map((P, i) => {
    const ta = h('span.mono', {
      text: A[P.r],
      style:
        'position:absolute;left:28px;top:50%;transform:translateY(-50%);font-size:28px;font-weight:600;color:#1f3a1c',
    });
    const tb = h('span.mono', {
      text: B[P.c],
      style:
        'position:absolute;right:28px;top:50%;transform:translateY(-50%);font-size:28px;font-weight:600;color:#3a2146',
    });
    const el = h('div.abs', { style: 'overflow:hidden;display:flex;transform-origin:50% 50%' }, [
      h('i', { style: 'flex:1;background:var(--blob-1)' }),
      h('i', { style: 'flex:1;background:var(--blob-2)' }),
      ta,
      tb,
    ]);
    stage.append(el);
    return { el, ta, tb, i, ph: rand() * 6.28 };
  });

  // Rows that get pulled out and pushed back in somewhere else.
  const moves = [];
  let clock = 5.0;
  for (let m = 0; m < 34; m++) {
    const dur = lerp(0.5, 0.16, m / 33);
    moves.push({
      bar: Math.floor(rand() * TOTAL),
      by: (rand() - 0.5) * 500,
      at: clock,
      dur: dur * 1.8,
      dir: rand() < 0.5 ? -1 : 1,
    });
    clock += dur * 0.75;
  }
  const FALL = 7.55;

  // Landing spots: a heap along the floor.
  const heights = new Float32Array(1080).fill(0);
  bars.forEach((Bar) => {
    const w = 90 + rand() * 90;
    let best = null;
    for (let tries = 0; tries < 5; tries++) {
      const cx = 40 + w / 2 + rand() * (1000 - w);
      const x0 = Math.floor(cx - w / 2);
      const x1 = Math.floor(cx + w / 2);
      let top = 0;
      for (let x = x0; x <= x1; x++) top = Math.max(top, heights[x]);
      if (!best || top < best.top) best = { cx, x0, x1, top };
    }
    const rest = best.top + 9;
    for (let x = best.x0; x <= best.x1; x++) heights[x] = rest;
    Bar.pile = { x: best.cx, y: 1890 - rest, w, rot: (rand() - 0.5) * 50 };
  });

  // Sound: pops as the lists grow, ticks that speed up as the stack doubles, a tick and a
  // knock for each row moved, then a clatter as it all lands.
  const sounds = [];
  for (let side = 0; side < 2; side++)
    for (let i = 0; i < N; i++)
      sounds.push({
        t: 0.2 + 1.5 * Math.pow(i / N, 0.6) + side * 0.05,
        s: 'pop',
        f: penta(2 + i) * (side ? 0.75 : 1),
        v: 0.26,
        pan: side ? 0.4 : -0.4,
      });
  sounds.push({ t: 1.95, s: 'whoosh', f: 500, f2: 1800, dur: 0.75, v: 0.3 });
  let lastTick = 0;
  for (let k = 1; k <= TOTAL; k++) {
    const t = 2.3 + (2.4 * Math.log(k)) / Math.log(TOTAL);
    if (t - lastTick < 0.035) continue;
    lastTick = t;
    sounds.push({ t, s: 'tick', f: 700 + 1100 * (Math.log(k) / Math.log(TOTAL)), v: 0.2 });
  }
  sounds.push({ t: 4.75, s: 'note', f: penta(12), v: 0.3, tau: 0.4 });
  // Only the moves that happen before the stack gives way: a light tick as a row is
  // pulled out and a knock as it goes back in, each a little higher than the last.
  moves
    .filter((M) => M.at < FALL - 0.25)
    .forEach((M, k) => {
      sounds.push({ t: M.at, s: 'tick', f: 1300 + k * 60, v: 0.2, pan: M.dir * 0.4 });
      const back = M.at + M.dur * 0.92;
      if (back < FALL - 0.05) sounds.push({ t: back, s: 'wood', f: 330 + k * 18, v: 0.24, pan: M.dir * 0.2 });
    });
  // The collapse has a few sounds to choose from: ?fall=beads, paper, cascade or drop.
  // With no choice it is a whoosh, a wooden clatter and two thumps.
  const fallSound = new URLSearchParams(location.search).get('fall') || (window.OPT && window.OPT.fall) || 'clatter';
  const landing = (Bar) => FALL + ((Bar.i + 0.5) / TOTAL) * 0.55 + 0.62;
  const panOf = (Bar) => (Bar.pile.x - 540) / 600;
  if (fallSound === 'beads') {
    // Like a jar of beads spilling: lots of tiny, bright, glassy plinks and nothing low.
    bars.forEach((Bar) => {
      sounds.push({
        t: landing(Bar),
        s: 'note',
        f: penta(9 + ((Bar.i * 7) % 9)),
        tau: 0.045,
        v: 0.1 + ((Bar.i * 3) % 4) * 0.02,
        pan: panOf(Bar),
      });
      if (Bar.i % 3 === 0)
        sounds.push({
          t: landing(Bar) + 0.3,
          s: 'note',
          f: penta(11 + ((Bar.i * 5) % 8)),
          tau: 0.03,
          v: 0.06,
          pan: panOf(Bar),
        });
    });
  } else if (fallSound === 'paper') {
    // Like a stack of cards sliding off a table: soft rustles, no notes, one quiet thump.
    sounds.push({ t: FALL - 0.05, s: 'whoosh', f: 1200, f2: 300, dur: 1.0, v: 0.22 });
    for (let k = 0; k < 16; k++)
      sounds.push({
        t: FALL + 0.2 + k * 0.07 + (k % 3) * 0.012,
        s: 'whoosh',
        f: 1800 + (k % 4) * 500,
        f2: 4200 - (k % 3) * 600,
        dur: 0.11 + (k % 4) * 0.035,
        v: 0.2 - k * 0.008,
        pan: ((k * 5) % 9) / 4.5 - 1,
      });
    sounds.push({ t: FALL + 0.7, s: 'thud', f: 55, v: 0.22 });
  } else if (fallSound === 'cascade') {
    // Musical: a run of soft notes tumbling down the scale to a low one.
    for (let k = 0; k < 16; k++)
      sounds.push({
        t: FALL + 0.12 + 1.15 * Math.pow(k / 15, 0.85),
        s: 'note',
        f: penta(13 - k),
        tau: 0.2,
        v: 0.3,
        pan: k % 2 ? 0.3 : -0.3,
      });
    sounds.push({ t: FALL + 1.36, s: 'note', f: penta(-5), tau: 0.8, v: 0.42 });
  } else if (fallSound === 'drop') {
    // Minimal: one tone sinking, a soft thump, and a few knocks as it settles.
    sounds.push({ t: FALL + 0.02, s: 'slide', f: 520, f2: 75, dur: 0.72, v: 0.36 });
    sounds.push({ t: FALL + 0.68, s: 'thud', f: 52, v: 0.5 });
    for (let k = 0; k < 6; k++)
      sounds.push({
        t: FALL + 0.85 + k * 0.11 + k * k * 0.012,
        s: 'wood',
        f: 300 + ((k * 67) % 160),
        v: 0.2 - k * 0.028,
        pan: k % 2 ? 0.4 : -0.4,
      });
  } else {
    sounds.push({ t: FALL - 0.05, s: 'whoosh', f: 900, f2: 180, dur: 1.1, v: 0.4 });
    bars.forEach((Bar) =>
      sounds.push({
        t: landing(Bar),
        s: 'wood',
        f: 260 + ((Bar.i * 53) % 420),
        v: 0.1 + ((Bar.i * 7) % 5) * 0.025,
        pan: panOf(Bar),
      }),
    );
    sounds.push({ t: FALL + 0.62, s: 'thud', f: 60, v: 0.5 });
    sounds.push({ t: FALL + 1.05, s: 'thud', f: 52, v: 0.32 });
  }
  window.__sounds = sounds;

  const count = h('div.display', {
    style: 'position:absolute;left:0;right:0;top:330px;text-align:center;font-size:86px;font-weight:700',
  });
  stage.append(count);
  const cap = (text) => {
    const el = h('div.caption', { text, style: 'top:190px' });
    stage.append(el);
    return el;
  };
  const caps = [
    [cap(`${N} programs each.`), 0.2, 2.0],
    [cap('Every possible pair.'), 2.2, 4.8],
    [cap('Sort them by hand?'), 5.0, FALL + 0.3],
    [cap('There has to be a better way.'), FALL + 1.0, 20],
  ];

  PW.run({
    duration: 10,
    render(t) {
      for (const [el, a, b] of caps) {
        el.style.opacity = win(t, a, b, 0.3).toFixed(3);
        el.style.transform = `translateY(${lerp(24, 0, clamp((t - a) / 0.3)).toFixed(1)}px)`;
      }
      const leave = p(t, 2.0, 0.7, E.in);
      for (const list of rows)
        for (const R of list) {
          const appear = 0.2 + 1.5 * Math.pow(R.i / N, 0.6) + R.side * 0.05;
          const pop = p(t, appear, 0.35, E.outBack);
          const x = LX[R.side] + (R.side ? 1 : -1) * leave * 700;
          put(R.el, x, LY + R.i * LSTEP, clamp(pop * 3) * (1 - leave), lerp(0.6, 1, pop));
        }
      // How many pairs exist so far: doubling, so it starts readable and ends absurd.
      const g = clamp((t - 2.3) / 2.4);
      const n = t < 2.3 ? 0 : Math.min(TOTAL, Math.pow(TOTAL, g));
      const hgt = Math.min(70, TALL / Math.max(1, n));
      const sway = clamp((t - 5.0) / (FALL - 5.0));
      const lean = p(t, FALL - 0.5, 0.9, E.in);
      bars.forEach((Bar) => {
        const born = clamp(n - Bar.i);
        if (born <= 0) {
          Bar.el.style.opacity = 0;
          return;
        }
        const up = (Bar.i + 0.5) / Math.max(1, Math.min(n, TOTAL));
        let w = BW;
        let hh = Math.max(2.4, hgt * lerp(0.62, 0.84, clamp((hgt - 6) / 30)));
        let x = 540;
        let y = BASE - (Bar.i + 0.5) * hgt;
        let rot = 0;
        x += Math.sin(t * 5.2) * 46 * sway * sway * up * up + lean * 260 * up * up;
        for (const M of moves) {
          if (M.bar !== Bar.i || t < M.at) continue;
          const u = clamp((t - M.at) / M.dur);
          const out = Math.sin(Math.min(1, u * 1.0) * Math.PI);
          x += M.dir * out * 330;
          y += M.by * E.inOut(u);
          hh = Math.max(hh, lerp(hh, 16, out));
        }
        // The fall: the base gives way first.
        const f = clamp((t - FALL - up * 0.55) / 1.2);
        if (f > 0) {
          const e = E.outBounce(Math.pow(f, 1.3));
          x = lerp(x, Bar.pile.x, E.out(f));
          y = lerp(y, Bar.pile.y, e);
          w = lerp(w, Bar.pile.w, E.out(f));
          hh = lerp(hh, 20, E.out(f));
          rot = lerp(0, Bar.pile.rot, E.out(f));
        }
        Bar.el.style.width = `${w.toFixed(1)}px`;
        Bar.el.style.height = `${hh.toFixed(2)}px`;
        Bar.el.style.borderRadius = `${Math.min(18, hh / 2).toFixed(1)}px`;
        const text = clamp((hh - 34) / 14).toFixed(2);
        Bar.ta.style.opacity = text;
        Bar.tb.style.opacity = text;
        put(Bar.el, x - w / 2, y - hh / 2, born, 1, rot);
      });
      const shown = Math.floor(n);
      count.textContent = t < 2.3 ? `${N} × ${N}` : `${shown} pair${shown === 1 ? '' : 's'}`;
      count.style.opacity = p(t, 0.3, 0.3).toFixed(3);
    },
  });
})();
