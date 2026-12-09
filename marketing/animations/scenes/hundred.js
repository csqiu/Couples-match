// Scene "hundred": a 10 x 10 grid of pairs, one for every line a couple with ten programs
// each could rank. Then some pairs get tied two by two with an "=": the order between
// them cannot change the match.
// Parameters: side (programs each, default 10), says (the line when the ties appear),
// after (the closing line).
(() => {
  const { h, put, p, E, lerp, clamp, rng, penta, kit } = PW;

  PW.scene('hundred', (world, params, { stage }) => {
    const length = 9.4;
    const MANY = 3.4;
    const CANT = 7.2;
    const N = params.side ?? 10;
    const STEP = 860 / N;
    const X0 = 540 - ((N - 1) * STEP) / 2;
    const Y0 = 580;
    const at = (r, c) => ({ x: X0 + c * STEP, y: Y0 + r * STEP });
    const marks = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) marks.push({ r, c, pair: kit.pair(stage, STEP * 0.54) });
    // Ties join two pairs where each partner does better in one of them.
    const rand = rng(21);
    const used = new Set();
    const ties = [];
    for (let tries = 0; tries < 400 && ties.length < 12; tries++) {
      const r = Math.floor(rand() * (N - 1));
      const c = 1 + Math.floor(rand() * (N - 1));
      const r2 = r + 1;
      const c2 = c - 1;
      if (c2 < 0 || r2 >= N || used.has(r * N + c) || used.has(r2 * N + c2)) continue;
      used.add(r * N + c).add(r2 * N + c2);
      const a = at(r, c);
      const b = at(r2, c2);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const bar = h('div.abs', {
        style: `width:${len.toFixed(1)}px;height:6px;margin-top:-3px;border-radius:3px;background:var(--action);transform-origin:0 50%`,
      });
      const eq = h('div.abs.display', {
        text: '=',
        style:
          'width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:30px;font-weight:700;display:flex;align-items:center;justify-content:center',
      });
      stage.append(bar, eq);
      ties.push({ a, b, bar, eq, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI });
    }
    const says = kit.line(stage, params.says ?? 'Many orders work the same way.', 'font-size:50px');
    const after = kit.line(stage, params.after ?? "They can't change your match.", 'font-size:56px;font-weight:700');
    const born = (r, c) => 0.3 + (r + c) * 0.06;

    return {
      length,
      moments: { grid: 0.3, many: MANY, cant: CANT },
      frame: [470, 1620],
      title: { word: `${N * N} pairs`, sub: 'Ten programs each.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const dim = p(lt, MANY, 0.6);
        marks.forEach(({ r, c, pair }) => {
          const u = p(lt, born(r, c), 0.45, E.out);
          const o = used.has(r * N + c) ? 1 : lerp(1, 0.28, dim);
          const xy = at(r, c);
          pair.at(xy.x, xy.y, lerp(1.6, 0.5, u), clamp(u * 3) * o * out, lerp(0.5, 1, u));
        });
        ties.forEach((T, i) => {
          const u = p(lt, MANY + 0.3 + i * 0.16, 0.35, E.out);
          put(T.bar, T.a.x, T.a.y, u * 0.9 * out, 1, T.angle);
          T.bar.style.clipPath = `inset(0 ${((1 - u) * 100).toFixed(1)}% 0 0)`;
          put(
            T.eq,
            (T.a.x + T.b.x) / 2,
            (T.a.y + T.b.y) / 2,
            u * out,
            lerp(0.4, 1, p(lt, MANY + 0.4 + i * 0.16, 0.3, E.outBack)),
          );
        });
        const s = p(lt, MANY + 0.2, 0.4, E.out) * (1 - p(lt, CANT - 0.2, 0.3));
        put(says, 0, 1500, s * out);
        const u = p(lt, CANT, 0.45, E.out);
        put(after, 0, 1496 + lerp(24, 0, u), u * out);
      },
      // A rising pop per diagonal, a tick per tie, and a low closing note.
      sounds(cue) {
        for (let d = 0; d <= 2 * (N - 1); d += 2) cue(born(0, d) + 0.2, 'pop', penta(1 + d / 2), 0.16);
        ties.forEach((T, i) => cue(MANY + 0.3 + i * 0.16, 'tick', 900 + (i % 5) * 120, 0.16));
        cue(CANT, 'note', penta(4), 0.4, { tau: 0.9 });
        cue(CANT + 0.02, 'thud', 70, 0.22);
      },
    };
  });
})();
