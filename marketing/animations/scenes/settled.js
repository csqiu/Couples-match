// Scene "settled": on the grid of pairs, arrows run from a pair to pairs that are worse
// for both partners, and the part of the grid they cover is shaded. Then the pairs drop
// into the waiting pool, in the order the ranks alone give.
// Parameters: sources ([[row, column], ...] of the pairs the arrows start at, counted from 0),
// says, small (the two lines above the grid).
(() => {
  const { h, put, p, E, lerp, win, penta, kit } = PW;

  PW.scene('settled', (world, params, { stage }) => {
    const { N, STEP, GX, GY } = world;
    const SOURCES = (
      params.sources ?? [
        [1, 2],
        [4, 1],
        [2, 6],
      ]
    ).filter(([r, c]) => r < N - 1 && c < N - 1);
    const FIRST = 0.6;
    const EACH = 1.4;
    const FALL = FIRST + SOURCES.length * EACH + 0.8;
    const length = FALL + 1.6;
    world.showTokens();
    const centre = (r, c) => ({ x: GX + c * STEP + STEP / 2, y: GY + r * STEP + STEP / 2 });
    const marks = SOURCES.map(([r, c]) => {
      const shade = h('div.abs', {
        style: `width:${(N - c) * STEP}px;height:${(N - r) * STEP}px;border-radius:22px;background:color-mix(in srgb, var(--accent) 16%, transparent);border:3px solid color-mix(in srgb, var(--accent) 45%, transparent);box-sizing:border-box`,
      });
      const ring = h('div.abs', {
        style: `width:${STEP - 6}px;height:${STEP - 6}px;margin:${-(STEP - 6) / 2}px 0 0 ${-(STEP - 6) / 2}px;border-radius:50%;border:5px solid var(--action);box-sizing:border-box`,
      });
      stage.append(shade, ring);
      const a = centre(r, c);
      // Three arrows: worse for one partner, worse for the other, worse for both.
      const reach = Math.min(3, N - 1 - r, N - 1 - c);
      const arrows = [
        [0, reach],
        [reach, 0],
        [reach, reach],
      ].map(([dr, dc]) => {
        const b = centre(r + dr, c + dc);
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const ux = (b.x - a.x) / d;
        const uy = (b.y - a.y) / d;
        const from = { x: a.x + ux * 30, y: a.y + uy * 30 };
        const to = { x: b.x - ux * 14, y: b.y - uy * 14 };
        const head = h('div.abs', {
          style:
            'width:0;height:0;margin:-11px 0 0 -6px;border-left:20px solid var(--action);border-top:11px solid transparent;border-bottom:11px solid transparent',
        });
        stage.append(head);
        return { bar: kit.bar(stage, from, to), head, to, angle: (Math.atan2(uy, ux) * 180) / Math.PI };
      });
      return { r, c, a, shade, ring, arrows };
    });
    const says = kit.line(stage, params.says ?? 'Your ranks settle these.', 'font-size:56px;font-weight:700');
    const small = h('div.abs.muted', {
      text: params.small ?? 'Better for both of you goes higher.',
      style: 'left:0;width:1080px;text-align:center;font-size:38px;font-weight:500',
    });
    stage.append(small);

    return {
      length,
      cast: true,
      moments: { first: FIRST, fall: FALL },
      frame: world.poolFrame,
      title: { word: 'Already decided', sub: 'Your own ranks settle a lot.' },
      token(K, lt, st, t) {
        // A pair an arrow reaches steps back a little: it is settled.
        let under = 0;
        marks.forEach((M, i) => {
          if (K.r >= M.r && K.c >= M.c && !(K.r === M.r && K.c === M.c))
            under = Math.max(under, p(lt, FIRST + i * EACH + 0.3, 0.4));
        });
        st.o *= lerp(1, 0.55, under * (1 - p(lt, FALL, 0.3)));
        const toPool = p(lt, FALL + (K.r + K.c) * 0.012, 0.7, E.inOut);
        const pool = world.poolAt(K.k, t);
        st.x = lerp(st.x, pool.x, toPool);
        st.y = lerp(st.y, pool.y, toPool);
        st.s = lerp(st.s, 30, toPool);
      },
      render(lt) {
        const out = 1 - p(lt, FALL - 0.1, 0.3);
        marks.forEach((M, i) => {
          const T = FIRST + i * EACH;
          const u = p(lt, T, 0.3, E.outBack);
          put(M.ring, M.a.x, M.a.y, (u > 0 ? 1 : 0) * Math.min(1, u * 2) * out, lerp(1.6, 1, u));
          put(M.shade, GX + M.c * STEP, GY + M.r * STEP, p(lt, T + 0.3, 0.45) * out);
          M.arrows.forEach((A, k) => {
            const g = p(lt, T + 0.15 + k * 0.1, 0.35, E.out);
            A.bar.show((g > 0 ? 1 : 0) * out, g);
            put(A.head, A.to.x, A.to.y, p(lt, T + 0.4 + k * 0.1, 0.12) * out, 1, A.angle);
          });
        });
        const inn = win(lt, FIRST, length + 0.05, 0.3);
        put(says, 0, 590 + lerp(20, 0, p(lt, FIRST, 0.4, E.out)), inn);
        put(small, 0, 668, p(lt, FIRST + 0.4, 0.4) * (1 - p(lt, length, 0.3)));
      },
      // A swish of arrows for each pair, then the pairs rattle down into order.
      sounds(cue) {
        marks.forEach((M, i) => {
          const T = FIRST + i * EACH;
          cue(T, 'pop', penta(4 + i * 2), 0.24);
          cue(T + 0.15, 'whoosh', 900, 0.12, { f2: 1500, dur: 0.35 });
        });
        cue(FALL - 0.05, 'whoosh', 1500, 0.26, { f2: 350, dur: 0.8 });
        for (let k = 0; k < 12; k++)
          cue(FALL + 0.25 + k * 0.05, 'wood', 480 + ((k * 91) % 400), 0.1, { pan: (k % 5) / 2.5 - 1 });
        cue(FALL + 0.9, 'note', penta(8), 0.34, { tau: 0.6 });
      },
    };
  });
})();
