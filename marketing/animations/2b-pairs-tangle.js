// Lists 2B: two lists grow, a line joins every program to every program on the other
// list, someone tries to put the pairs in order, and it all becomes a tangle.
(() => {
  const { h, svg, look, put, p, E, clamp, lerp, rng, win } = PW;
  const stage = document.getElementById('stage');
  look(stage, 'tech', 'sageplum');
  stage.classList.add('wash');
  const N = 12;
  const A = ['UCSF', 'Stanford', 'Penn', 'Duke', 'Michigan', 'UCLA', 'Emory', 'Yale', 'Mayo', 'NYU', 'Utah', 'Iowa'];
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
  ];
  const rand = rng(31);
  const RW = 300;
  const RH = 78;
  const STEP = 94;
  const X = [60, 720];
  const Y0 = 520;

  const art = svg('svg', { width: 1080, height: 1920, style: 'position:absolute;left:0;top:0' });
  const grad = svg('linearGradient', { id: 'g', gradientUnits: 'userSpaceOnUse', x1: 360, x2: 720, y1: 0, y2: 0 });
  grad.append(svg('stop', { offset: 0, 'stop-color': '#5f7d5a' }), svg('stop', { offset: 1, 'stop-color': '#6b4a7a' }));
  const defs = svg('defs');
  defs.append(grad);
  art.append(defs);
  stage.append(art);

  const rows = [0, 1].map((side) =>
    Array.from({ length: N }, (_, i) => {
      const el = h(
        `div.abs.pill.row${side + 1}.c${side + 1}`,
        { style: `width:${RW}px;height:${RH}px;padding-left:8px;box-shadow:var(--shadow-soft)` },
        [
          h('span.mono', { text: i + 1, style: 'width:62px;text-align:center;font-size:30px;flex-shrink:0' }),
          h('span', { text: (side ? B : A)[i], style: 'font-size:34px' }),
        ],
      );
      stage.append(el);
      // Where this row ends up in the mess.
      const mess = { x: 40 + rand() * 700, y: 380 + rand() * 1350, rot: (rand() - 0.5) * 130, delay: rand() * 0.5 };
      return { el, i, side, mess };
    }),
  );
  const lines = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const el = svg('path', {
        fill: 'none',
        stroke: 'url(#g)',
        'stroke-width': 3,
        'stroke-linecap': 'round',
        pathLength: 1,
        'stroke-dasharray': 1,
      });
      art.append(el);
      lines.push({ el, i, j, k: lines.length, ph: rand() * 6.28, ph2: rand() * 6.28 });
    }

  // Rounds of reshuffling, each faster than the last.
  const ROUNDS = 6;
  const perm = [[0, 1].map(() => Array.from({ length: N }, (_, i) => i))];
  for (let k = 0; k < ROUNDS; k++)
    perm.push(
      perm[k].map((list) => {
        const next = list.slice();
        for (let s = 0; s < 3 + k * 2; s++) {
          const a = Math.floor(rand() * N);
          const b = Math.floor(rand() * N);
          [next[a], next[b]] = [next[b], next[a]];
        }
        return next;
      }),
    );
  const roundAt = [];
  let clock = 4.8;
  for (let k = 0; k < ROUNDS; k++) {
    roundAt.push(clock);
    clock += 0.6 - k * 0.07;
  }
  const MESS = clock + 0.05;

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
    [cap('12 programs each.'), 0.2, 2.2],
    [cap('Every possible pair.'), 2.4, 4.6],
    [cap('Now put them in order.'), 4.8, MESS + 0.2],
    [cap('Where do you even start?'), MESS + 0.8, 20],
  ];

  PW.run({
    duration: 10,
    render(t) {
      for (const [el, a, b] of caps) {
        el.style.opacity = win(t, a, b, 0.3).toFixed(3);
        el.style.transform = `translateY(${lerp(24, 0, clamp((t - a) / 0.3)).toFixed(1)}px)`;
      }
      let k = -1;
      for (let i = 0; i < ROUNDS; i++) if (t >= roundAt[i]) k = i;
      const u = k < 0 ? 0 : p(t, roundAt[k], ((roundAt[k + 1] ?? MESS) - roundAt[k]) * 0.9, E.inOut);
      const chaos = clamp((t - 4.8) / (MESS - 4.8));
      const at = [[], []];
      for (const list of rows)
        for (const R of list) {
          const appear = 0.25 + 1.7 * Math.pow(R.i / N, 0.6) + R.side * 0.06;
          const pop = p(t, appear, 0.4, E.outBack);
          const from = perm[Math.max(0, k)][R.side].indexOf(R.i);
          const to = perm[k + 1][R.side].indexOf(R.i);
          const moving = from !== to ? Math.sin(u * Math.PI) : 0;
          let x = X[R.side] + moving * (R.side ? -70 : 70);
          let y = Y0 + lerp(from, to, u) * STEP;
          let rot = Math.sin(t * 17 + R.i * 2.1 + R.side) * 6 * chaos * chaos;
          const m = p(t, MESS + R.mess.delay * 0.6, 1.3, E.outQuint);
          const wob = t > MESS ? Math.sin(t * 1.3 + R.i) * 14 : 0;
          x = lerp(x, R.mess.x, m);
          y = lerp(y, R.mess.y + wob, m);
          rot = lerp(rot, R.mess.rot + wob * 0.3, m);
          put(R.el, x, y, clamp(pop * 3), lerp(0.6, 1, pop), rot);
          R.el.style.zIndex = moving > 0.05 ? 3 : 2;
          // Line anchor: the inner edge of the row, sliding to its center in the mess.
          const edge = R.side ? 0 : RW;
          at[R.side][R.i] = { x: x + lerp(edge, RW / 2, m), y: y + RH / 2 };
        }
      const drawn = clamp((t - 2.3) / 2.2);
      const wig = 30 * chaos + 190 * p(t, MESS, 1.4, E.out);
      for (const L of lines) {
        const a = at[0][L.i];
        const b = at[1][L.j];
        const on = clamp(drawn * lines.length - L.k);
        L.el.style.opacity = on > 0 ? lerp(0.5, 0.34, p(t, MESS, 1)).toFixed(3) : 0;
        if (on <= 0) continue;
        L.el.setAttribute('stroke-dashoffset', (1 - E.out(on)).toFixed(3));
        const mx = (b.x - a.x) / 2;
        const w1x = Math.sin(t * 2.2 + L.ph) * wig;
        const w1y = Math.cos(t * 1.9 + L.ph2) * wig;
        const w2x = Math.sin(t * 2.5 + L.ph2) * wig;
        const w2y = Math.cos(t * 1.7 + L.ph) * wig;
        L.el.setAttribute(
          'd',
          `M${a.x.toFixed(1)} ${a.y.toFixed(1)}C${(a.x + mx + w1x).toFixed(1)} ${(a.y + w1y).toFixed(1)} ${(b.x - mx + w2x).toFixed(1)} ${(b.y + w2y).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
        );
      }
      const shown = Math.round(clamp(drawn) * 144);
      count.textContent =
        t < 2.3
          ? `${Math.min(N, Math.round(clamp((t - 0.2) / 1.9) * N))} × ${Math.min(N, Math.round(clamp((t - 0.2) / 1.9) * N))}`
          : `${shown} pairs`;
      count.style.opacity = (p(t, 0.3, 0.3) * (1 - p(t, MESS + 0.2, 0.5) * 0)).toFixed(3);
    },
  });
})();
