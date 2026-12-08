// Lists 2A: two lists grow, cross into a 10 x 10 grid of pairs, someone tries to sort
// the grid, and the whole thing falls into a heap.
(() => {
  const { h, look, put, p, E, clamp, lerp, rng, win } = PW;
  const stage = document.getElementById('stage');
  look(stage, 'tech', 'sageplum');
  stage.classList.add('wash');
  const N = 10;
  const A = ['UCSF', 'Stanford', 'Penn', 'Duke', 'Michigan', 'UCLA', 'Emory', 'Yale', 'Mayo', 'NYU'];
  const B = ['Hopkins', 'Columbia', 'Brigham', 'UW', 'Vanderbilt', 'Cornell', 'Baylor', 'OHSU', 'Pitt', 'UNC'];
  const rand = rng(7);

  // List layout (phase 1) and grid layout (phase 2).
  const LW = 420;
  const LH = 84;
  const LGAP = 14;
  const LX = [90, 570];
  const LY = 520;
  const CELL = 84;
  const CG = 8;
  const GX = 150;
  const GY = 560;

  const heads = [0, 1].map((side) =>
    Array.from({ length: N }, (_, i) => {
      const num = h('span.mono', { text: i + 1, style: 'width:64px;text-align:center;font-size:32px;flex-shrink:0' });
      const name = h('span', { text: (side ? B : A)[i], style: 'font-size:36px' });
      const el = h(
        `div.abs.pill.row${side + 1}.c${side + 1}`,
        { style: `width:${LW}px;height:${LH}px;overflow:hidden;padding-left:8px` },
        [num, name],
      );
      stage.append(el);
      return { el, name, i, side };
    }),
  );
  const cells = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const el = h(
        'div.abs',
        {
          style: `width:${CELL}px;height:${CELL}px;border-radius:22px;overflow:hidden;display:flex;box-shadow:var(--shadow-soft)`,
        },
        [
          h('span.mono.c1', {
            text: r + 1,
            style:
              'flex:1;display:flex;align-items:center;justify-content:center;background:var(--hero-row-1);font-size:26px;font-weight:600;border:2px solid var(--hero-edge-1);border-right:0;border-radius:22px 0 0 22px',
          }),
          h('span.mono.c2', {
            text: c + 1,
            style:
              'flex:1;display:flex;align-items:center;justify-content:center;background:var(--hero-row-2);font-size:26px;font-weight:600;border:2px solid var(--hero-edge-2);border-left:0;border-radius:0 22px 22px 0',
          }),
        ],
      );
      stage.append(el);
      cells.push({ el, r, c, x: GX + c * (CELL + CG), y: GY + r * (CELL + CG) });
    }

  // Sorting attempt: rounds of swaps, each round moving more cells.
  const ROUNDS = 7;
  const slots = [cells.map((_, i) => i)];
  for (let k = 0; k < ROUNDS; k++) {
    const next = slots[k].slice();
    const swaps = 6 + k * 7;
    for (let s = 0; s < swaps; s++) {
      const a = Math.floor(rand() * 100);
      const b = Math.floor(rand() * 100);
      [next[a], next[b]] = [next[b], next[a]];
    }
    slots.push(next);
  }
  const roundAt = [];
  let clock = 4.7;
  for (let k = 0; k < ROUNDS; k++) {
    roundAt.push(clock);
    clock += 0.52 - k * 0.045;
  }
  const FALL = clock + 0.1;

  // Where everything lands: drop pieces onto a height map so they pile up.
  const FLOOR = 1880;
  const heights = new Float32Array(1080).fill(0);
  const drop = (w, hgt) => {
    // Try a few spots and take the lowest, so pieces settle into the gaps.
    let best = null;
    for (let tries = 0; tries < 3; tries++) {
      const cx = 70 + rand() * 940;
      const x0 = Math.max(0, Math.floor(cx - w / 2));
      const x1 = Math.min(1079, Math.floor(cx + w / 2));
      let top = 0;
      for (let x = x0; x <= x1; x++) top = Math.max(top, heights[x]);
      if (!best || top < best.top) best = { cx, x0, x1, top };
    }
    const rest = best.top + hgt * 0.5;
    for (let x = best.x0; x <= best.x1; x++) heights[x] = rest;
    return { x: best.cx, y: FLOOR - rest, rot: (rand() - 0.5) * 80, delay: rand() * 0.45 };
  };
  const order = cells.map((_, i) => i).sort((a, b) => cells[b].r - cells[a].r + (rand() - 0.5) * 3);
  order.forEach((i) => (cells[i].pile = drop(CELL, CELL)));
  heads.flat().forEach((H) => (H.pile = drop(CELL, CELL)));

  const cap = (text, top = 250) => {
    const el = h('div.caption', { text, style: `top:${top}px` });
    stage.append(el);
    return el;
  };
  const caps = [
    [cap('10 programs each.'), 0.2, 2.5],
    [cap('100 ways to pair them.'), 2.7, 4.5],
    [cap('Now rank all 100.'), 4.7, FALL + 0.3],
    [cap('…good luck.'), FALL + 0.9, 20],
  ];

  const fallPos = (t, x, y, rot, P) => {
    const u = clamp((t - FALL - P.delay) / 1.15);
    if (u <= 0) return [x, y, rot];
    const e = E.outBounce(Math.pow(u, 1.25));
    return [lerp(x, P.x - CELL / 2, E.out(u)), lerp(y, P.y - CELL / 2, e), lerp(rot, P.rot, E.out(u))];
  };

  PW.run({
    duration: 10,
    render(t) {
      for (const [el, a, b] of caps) {
        const o = win(t, a, b, 0.3);
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translateY(${lerp(24, 0, clamp((t - a) / 0.3)).toFixed(1)}px)`;
      }
      const toGrid = (i) => p(t, 2.5 + i * 0.03, 0.9, E.inOut);
      const shake = t > 4.7 && t < FALL ? clamp((t - 4.7) / (FALL - 4.7)) : 0;
      for (const list of heads)
        for (const H of list) {
          // Rows appear faster and faster.
          const appear = 0.25 + 1.75 * Math.pow(H.i / N, 0.62) + H.side * 0.07;
          const pop = p(t, appear, 0.4, E.outBack);
          const g = toGrid(H.i);
          const lx = LX[H.side];
          const ly = LY + H.i * (LH + LGAP);
          const gx = H.side ? GX + H.i * (CELL + CG) : GX - CELL - 18;
          const gy = H.side ? GY - CELL - 18 : GY + H.i * (CELL + CG);
          H.el.style.width = `${lerp(LW, CELL, g).toFixed(1)}px`;
          H.name.style.opacity = (1 - clamp(g * 3)).toFixed(3);
          let [x, y, rot] = [lerp(lx, gx, g), lerp(ly, gy, g), 0];
          [x, y, rot] = fallPos(t, x, y, rot, H.pile);
          put(H.el, x, y, clamp(pop * 3), lerp(0.6, 1, pop), rot);
        }
      // Which round of swaps we are in.
      let k = -1;
      for (let i = 0; i < ROUNDS; i++) if (t >= roundAt[i]) k = i;
      const before = slots[Math.max(0, k)];
      const after = slots[k + 1];
      const where = [];
      if (k >= 0) {
        const dur = (roundAt[k + 1] ?? FALL) - roundAt[k];
        const u = p(t, roundAt[k], dur * 0.85, E.inOut);
        before.forEach((cell, slot) => (where[cell] = { from: slot, u }));
        after.forEach((cell, slot) => (where[cell].to = slot));
      }
      cells.forEach((C, i) => {
        const appear = 3.05 + (C.r + C.c) * 0.055;
        const pop = p(t, appear, 0.35, E.outBack);
        let x = C.x;
        let y = C.y;
        let rot = 0;
        let lift = 0;
        if (k >= 0) {
          const w = where[i];
          const a = cells[w.from];
          const b = cells[w.to];
          x = lerp(a.x, b.x, w.u);
          y = lerp(a.y, b.y, w.u);
          lift = w.from === w.to ? 0 : Math.sin(w.u * Math.PI);
          rot = Math.sin(t * 23 + i * 1.7) * 9 * shake * shake;
          x += Math.sin(t * 31 + i * 2.3) * 5 * shake * shake;
          y += Math.cos(t * 27 + i * 1.1) * 5 * shake * shake;
        }
        [x, y, rot] = fallPos(t, x, y, rot, C.pile);
        put(C.el, x, y, clamp(pop * 3), pop * (1 + lift * 0.22), rot);
        C.el.style.zIndex = lift > 0.05 ? 3 : 2;
      });
    },
  });
})();
