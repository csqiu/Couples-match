// Scene "net": a couple's list, then a second block under it where one partner has a
// program and the other has No Match: a safety net under the main list.
// Also PW.netList, the list with its net, which the scenes after this one draw again, and
// PW.noMatchPill, the grey No Match look.
// Parameters: pairs ([[row, column], ...] of the main list), tag, order, ensure (captions).
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const K = 0.6;
  const W = 680;
  const X = 110;
  const STEP = 94;
  const TOP = 470;

  /** Greys a pill and names it No Match. */
  const noMatch = (pill) => {
    pill.textContent = 'No Match';
    pill.className = 'pill';
    Object.assign(pill.style, {
      background: 'color-mix(in srgb, var(--muted) 14%, transparent)',
      color: 'var(--muted)',
      border: '2px dashed color-mix(in srgb, var(--muted) 55%, transparent)',
    });
  };

  PW.noMatchPill = noMatch;

  /** The main rows, then each of partner 1's programs with No Match, then each of partner 2's. */
  PW.netList = (stage, world, pairs) => {
    const P = world.PROGRAMS.map((list) => list.map((x) => x[0]));
    const main = pairs ?? [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
      [2, 1],
    ];
    const specs = [
      ...main.map(([r, c]) => ({ kind: 'main', names: [P[0][r], P[1][c]] })),
      ...P[0].map((name) => ({ kind: 'net', side: 0, names: [name, ''] })),
      ...P[1].map((name) => ({ kind: 'net', side: 1, names: ['', name] })),
    ];
    const rows = specs.map((S, i) => {
      const R = kit.row(stage, S.names, { k: K, w: W, num: i + 1, font: 30 });
      if (S.kind === 'net') noMatch(R.pills[1 - S.side]);
      return { ...S, ...R };
    });
    const first = main.length;
    return {
      rows,
      first,
      X,
      W,
      H: 148 * K,
      /** Top of row i; the net sits a little apart from the main list. */
      Y: (i) => TOP + i * STEP + (i >= first ? 26 : 0),
    };
  };

  PW.scene('net', (world, params, { stage }) => {
    const length = 14;
    const MAIN = 0.4;
    const MINE = 2.6;
    const THEIRS = 5.6;
    const ORDER = 8.6;
    const ENSURE = 11.2;
    const L = PW.netList(stage, world, params.pairs);
    const netTop = L.Y(L.first) - 12;
    const netH = L.Y(L.rows.length - 1) + L.H + 12 - netTop;
    // The net: a dashed frame around the No Match rows, with a tag.
    const frame = h('div.abs', {
      style: `width:${L.W + 28}px;height:${netH}px;border:5px dashed var(--action);border-radius:34px;box-sizing:border-box`,
    });
    const tag = h('div.abs.pill', {
      text: params.tag ?? 'Safety net',
      style:
        'padding:10px 20px;font-size:26px;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
    });
    stage.append(frame, tag);
    const order = kit.line(stage, params.order ?? 'Each block in your own order.', 'font-size:50px');
    const ensure = kit.line(
      stage,
      params.ensure ?? 'If one of you can match, you will.',
      'font-size:54px;font-weight:700',
    );

    return {
      length,
      moments: { main: MAIN, mine: MINE, theirs: THEIRS, order: ORDER, ensure: ENSURE },
      frame: [430, 1720],
      title: { word: 'The safety net', sub: 'No Match rows, under your list.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        let k = 0;
        L.rows.forEach((R, i) => {
          const T = R.kind === 'main' ? MAIN + i * 0.1 : (R.side ? THEIRS : MINE) + (k++ % 3) * 0.3;
          const u = p(lt, T, 0.45, E.out);
          put(
            R.el,
            L.X + (1 - u) * (R.kind === 'main' ? 0 : R.side ? 60 : -60),
            L.Y(i) + (R.kind === 'main' ? (1 - u) * 24 : 0),
            u * out,
          );
        });
        const f = p(lt, MINE - 0.3, 0.5);
        put(frame, L.X - 14, netTop, f * out);
        frame.style.clipPath = `inset(0 0 ${((1 - p(lt, MINE - 0.3, THEIRS + 0.9 - MINE, E.inOut)) * 100).toFixed(1)}% 0)`;
        const t = p(lt, MINE + 0.2, 0.4, E.outBack);
        put(tag, L.X + L.W + 30, netTop + 30, (t > 0 ? 1 : 0) * Math.min(1, t * 2) * out, lerp(0.6, 1, t));
        put(order, 0, 1590, p(lt, ORDER, 0.4) * (1 - p(lt, ENSURE - 0.2, 0.3)) * out);
        put(ensure, 0, 1586 + lerp(24, 0, p(lt, ENSURE, 0.4, E.out)), p(lt, ENSURE, 0.4) * out);
      },
      // A knock for each net row, and a warm note when the net is whole.
      sounds(cue) {
        cue(MAIN, 'whoosh', 500, 0.14, { f2: 1200, dur: 0.5 });
        [MINE, THEIRS].forEach((T, side) => {
          for (let i = 0; i < 3; i++)
            cue(T + i * 0.3 + 0.3, 'wood', 340 + i * 40 + side * 60, 0.26, { pan: side ? 0.3 : -0.3 });
        });
        cue(ORDER, 'tick', 1000, 0.18);
        cue(ENSURE, 'note', penta(7), 0.42, { tau: 0.9 });
        cue(ENSURE + 0.06, 'note', penta(9), 0.34, { tau: 0.9 });
      },
    };
  });
})();
