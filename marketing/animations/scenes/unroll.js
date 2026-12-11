// Scene "unroll": the grid of pairs fills one row at a time, the way a list is written when
// each of one partner's programs is paired with each of the other's, in order. Then a strip
// of No Match rows is added under it, and two arrows show that each partner's own order is
// still there. Stands in for "grid": if a "lists" scene comes first, its pills become the headers.
// Parameters: total, plus, solo (the lines under the grid), down, across (the arrow labels).
(() => {
  const { h, put, p, E, lerp, win, penta, kit } = PW;

  PW.scene('unroll', (world, params, { stage, start }) => {
    const { N, STEP, GX, GY } = world;
    const ROWS = 1.4;
    const EACH = 0.36;
    const TOTAL = ROWS + N * EACH + 0.3;
    const NOMATCH = TOTAL + 1.1;
    const SOLO = NOMATCH + 2.2;
    const length = SOLO + 4;
    world.grid = { start, end: start + length };
    world.showTokens();
    const born = (K) => ROWS + K.r * EACH + K.c * 0.022;
    const SIDE = N * STEP;

    const band = h('div.abs', {
      style: `width:${SIDE + 16}px;height:${STEP - 4}px;border-radius:20px;background:color-mix(in srgb, var(--action) 16%, transparent)`,
    });
    stage.append(band);
    const labels = Array.from({ length: N }, (_, r) => {
      const el = h('div.abs.mono.muted', {
        text: `${r * N + 1}–${(r + 1) * N}`,
        style: 'width:120px;font-size:24px;font-weight:600',
      });
      stage.append(el);
      return el;
    });
    // The No Match strip: one mark for each program, a partner's circle beside an empty one.
    const empty = () =>
      h('i.abs', {
        style:
          'width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;box-sizing:border-box;border:3px dashed color-mix(in srgb, var(--muted) 70%, transparent)',
      });
    const strip = [0, 1].map((side) =>
      Array.from({ length: N }, () => {
        const blank = empty();
        stage.append(blank);
        return { dot: kit.dot(stage, side + 1, 26), blank };
      }),
    );
    const stripY = (side) => GY + SIDE + 44 + side * 50;
    const stripName = h('div.abs.muted', {
      text: 'No Match',
      style: 'width:160px;text-align:right;font-size:26px;font-weight:600',
    });
    stage.append(stripName);
    const line = (text) => kit.line(stage, text, 'font-size:60px;font-weight:700');
    const total = line(params.total ?? `${N * N} pairs`);
    const plus = line(params.plus ?? `${N * N} pairs + ${2 * N} No Match rows`);
    const solo = line(params.solo ?? 'Same as applying on your own.');
    plus.style.fontSize = '50px';
    solo.style.fontSize = '54px';

    // The arrows: down the first partner's programs, across the second's.
    const head = () => {
      const el = h('div.abs', {
        style:
          'width:0;height:0;margin:-12px 0 0 -6px;border-left:22px solid var(--action);border-top:12px solid transparent;border-bottom:12px solid transparent',
      });
      stage.append(el);
      return el;
    };
    const AX = GX - 196;
    const AY = GY - 190;
    const arrows = [
      { bar: kit.bar(stage, { x: AX, y: GY + 8 }, { x: AX, y: GY + SIDE - 26 }), head: head(), angle: 90 },
      { bar: kit.bar(stage, { x: GX + 8, y: AY }, { x: GX + SIDE - 26, y: AY }), head: head(), angle: 0 },
    ];
    const tag = (text) => {
      const el = h('div.abs.pill', {
        text,
        style:
          'padding:8px 18px;font-size:26px;white-space:nowrap;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
      });
      stage.append(el);
      return el;
    };
    const tags = [tag(params.down ?? 'Your order'), tag(params.across ?? "Your partner's order")];

    return {
      length,
      cast: true,
      moments: { rows: ROWS, total: TOTAL, nomatch: NOMATCH, solo: SOLO },
      frame: [520, 1720],
      title: { word: 'Pair them up', sub: 'Each of your programs with each of theirs.' },
      token(K, lt, st) {
        st.form = p(lt, born(K), 0.5, E.out);
      },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        // The band sits on the row being written and steps down the grid.
        const row = Math.min(N - 1, Math.max(0, Math.floor((lt - ROWS) / EACH)));
        put(band, GX - 8, GY + row * STEP + 2, win(lt, ROWS, ROWS + N * EACH + 0.5, 0.25) * out);
        labels.forEach((el, r) =>
          put(
            el,
            GX + SIDE + 14,
            GY + r * STEP + 18,
            p(lt, ROWS + r * EACH + 0.3, 0.3) * (1 - p(lt, SOLO - 0.2, 0.3)) * out,
          ),
        );
        strip.forEach((list, side) =>
          list.forEach((M, i) => {
            const u = p(lt, NOMATCH + side * 0.35 + i * 0.03, 0.35, E.outBack);
            const o = (u > 0 ? 1 : 0) * Math.min(1, u * 2) * out;
            const x = GX + i * STEP + STEP / 2;
            put(M.dot, x + (side ? 9 : -9), stripY(side), o, lerp(0.5, 1, u));
            put(M.blank, x + (side ? -9 : 9), stripY(side), o, lerp(0.5, 1, u));
          }),
        );
        put(stripName, GX - 184, stripY(0) + 8, p(lt, NOMATCH + 0.2, 0.3) * out);
        put(total, 0, 1590, win(lt, TOTAL, NOMATCH + 0.05, 0.25) * out);
        put(plus, 0, 1596, win(lt, NOMATCH + 0.1, SOLO - 0.1, 0.25) * out);
        put(solo, 0, 1594, p(lt, SOLO + 0.2, 0.35) * out);
        arrows.forEach((A, i) => {
          const T = SOLO + 0.3 + i * 0.9;
          const g = p(lt, T, 0.6, E.out);
          A.bar.show((g > 0 ? 1 : 0) * out, g);
          put(A.head, i ? GX + SIDE - 26 : AX, i ? AY : GY + SIDE - 26, p(lt, T + 0.5, 0.12) * out, 1, A.angle);
          const u = p(lt, T + 0.1, 0.35, E.outBack);
          const w = tags[i].offsetWidth;
          put(
            tags[i],
            i ? GX + SIDE / 2 - w / 2 : AX - w / 2 - 4,
            i ? AY - 68 : GY - 70,
            (u > 0 ? 1 : 0) * Math.min(1, u * 2) * out,
            lerp(0.6, 1, u),
          );
        });
      },
      // A rising note as each row is written, a chime for the total, a rattle for the No
      // Match rows, and a swish for each arrow.
      sounds(cue) {
        cue(-0.05, 'whoosh', 400, 0.26, { f2: 1700, dur: 0.9 });
        for (let r = 0; r < N; r++) cue(ROWS + r * EACH + 0.25, 'pop', penta(r), 0.2);
        cue(TOTAL, 'note', penta(12), 0.4, { tau: 0.6 });
        for (let i = 0; i < 8; i++) cue(NOMATCH + i * 0.07, 'wood', 380 + i * 25, 0.14);
        cue(SOLO + 0.3, 'whoosh', 900, 0.14, { f2: 500, dur: 0.6 });
        cue(SOLO + 1.2, 'whoosh', 700, 0.14, { f2: 1300, dur: 0.6 });
        cue(SOLO + 1.7, 'note', penta(9), 0.34, { tau: 0.7 });
      },
    };
  });
})();
