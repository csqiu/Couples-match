// Scene "expand": two ranked lists of programs, then the couple's list written out from
// them: the first partner's #1 with each of the other's programs in order, then #2 with
// each, and so on. The list scrolls as it grows, then shrinks to a column of thin bars with
// a grey block of No Match rows under it.
// Also PW.mileRow, a list row with the distance between its two programs beside it.
// Parameters: block (the label on each block, "#" is replaced by the rank), total, net.
(() => {
  const { h, put, p, E, lerp, win, clamp, penta, kit } = PW;
  const K = 0.6;
  const W = 680;
  const X = 110;
  const STEP = 96;
  const TOP = 520;
  const BAR = 9;

  /** A row of the couple's list for the pair (r, c), with a distance pill (put it yourself). */
  PW.mileRow = (stage, world, r, c, opts) => {
    const T = world.tok(r, c);
    const R = kit.row(stage, [world.PROGRAMS[0][r][0], world.PROGRAMS[1][c][0]], opts);
    const miles = h('div.abs.pill', {
      text: world.milesText(T.mi),
      style: `padding:8px 18px;font-size:28px;white-space:nowrap;color:var(--band-${T.band});background:color-mix(in srgb, var(--band-${T.band}) 13%, transparent)`,
    });
    stage.append(miles);
    return { ...R, miles, num: R.el.firstChild };
  };

  PW.scene('expand', (world, params, { stage }) => {
    const { N, PROGRAMS } = world;
    const P = PROGRAMS.map((list) => list.map((x) => x[0]));
    const ALL = N * N;
    const WRITE = 2.0;
    const MORE = 3.4;
    const TOTAL = 6.8;
    const NOMATCH = 7.9;
    const length = 10.2;

    // The two ranked lists.
    const COLX = [150, 610];
    const heads = ['You', 'Your partner'].map((text) => {
      const el = h('div.abs.muted', { text, style: 'width:320px;text-align:center;font-size:34px;font-weight:600' });
      stage.append(el);
      return el;
    });
    const cols = P.map((list, side) =>
      list.map((name, i) => {
        const num = h(`div.abs.mono.c${side + 1}`, {
          text: i + 1,
          style: 'width:50px;text-align:right;font-size:28px;font-weight:600',
        });
        stage.append(num);
        return { el: kit.chip(stage, side, name, 'width:320px;height:56px;font-size:28px'), num };
      }),
    );

    // The couple's list, a block for each of the first partner's programs.
    const rows = [];
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++)
        rows.push(kit.row(stage, [P[0][r], P[1][c]], { k: K, w: W, num: r * N + c + 1, font: 30 }));
    const BLOCK = N * STEP - 22;
    const blocks = P[0].map((name, r) => {
      const bracket = h('div.abs', {
        style: `width:18px;height:${BLOCK}px;border:5px solid var(--action);border-left:0;border-radius:0 16px 16px 0;box-sizing:border-box`,
      });
      const tag = h('div.abs.pill', {
        text: (params.block ?? 'Your #').replace('#', `#${r + 1}`),
        style:
          'padding:10px 20px;font-size:28px;white-space:nowrap;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
      });
      stage.append(bracket, tag);
      return { bracket, tag };
    });
    const counter = kit.line(stage, '', 'font-size:60px;font-weight:700');

    // The whole list, small: a thin bar for each row, darker for a higher rank.
    const half = (n, rank) =>
      h('i', {
        style: `flex:1;border-radius:3px;background:var(--partner-${n});opacity:${lerp(1, 0.3, rank / (N - 1)).toFixed(2)}`,
      });
    const grey = () =>
      h('i', { style: 'flex:1;border-radius:3px;background:color-mix(in srgb, var(--muted) 32%, transparent)' });
    const bar = (top, kids) =>
      h(
        'div',
        { style: `position:absolute;left:0;top:${top}px;width:420px;height:${BAR - 3}px;display:flex;gap:4px` },
        kids,
      );
    const MINI = N * (N * BAR + 3);
    const mini = h(
      'div.abs',
      { style: `width:420px;height:${MINI}px;transform-origin:50% 0` },
      rows.map((R, i) => bar(i * BAR + Math.floor(i / N) * 3, [half(1, Math.floor(i / N)), half(2, i % N)])),
    );
    const net = h(
      'div.abs',
      { style: `width:420px;height:${2 * N * BAR}px` },
      Array.from({ length: 2 * N }, (_, i) => bar(i * BAR, i < N ? [half(1, i), grey()] : [grey(), half(2, i - N)])),
    );
    stage.append(mini, net);
    const ranks = P[0].map((name, r) => {
      const el = h('div.abs.mono.muted', {
        text: `#${r + 1}`,
        style: 'width:60px;text-align:right;font-size:24px;font-weight:600',
      });
      stage.append(el);
      return el;
    });
    const brace = (hgt, text, grey2) => {
      const colour = grey2 ? 'var(--muted)' : 'var(--action)';
      const bracket = h('div.abs', {
        style: `width:18px;height:${hgt}px;border:5px solid ${colour};border-left:0;border-radius:0 16px 16px 0;box-sizing:border-box`,
      });
      const tag = h('div.abs.pill', {
        text,
        style: `padding:10px 20px;font-size:28px;white-space:nowrap;background:${colour};color:var(--action-fg);box-shadow:var(--shadow-soft)`,
      });
      stage.append(bracket, tag);
      return { bracket, tag };
    };
    const all = brace(MINI, params.total ?? `${ALL} pairs`);
    const none = brace(2 * N * BAR, params.net ?? `${2 * N} No Match rows`, true);
    const MX = 300;
    const NETY = TOP + MINI + 16;

    /** How many rows are written at local time lt: the first block row by row, then faster. */
    const written = (lt) =>
      lt < MORE ? N * clamp((lt - WRITE) / 1.1) : N + (ALL - N) * p(lt, MORE, TOTAL - 0.6 - MORE, E.inOut);

    return {
      length,
      moments: { write: WRITE, more: MORE, total: TOTAL, nomatch: NOMATCH },
      frame: [440, 1700],
      title: { word: 'Write it out', sub: 'Each of your programs with each of theirs.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const gone = 1 - p(lt, WRITE - 0.1, 0.35);
        cols.forEach((list, side) =>
          list.forEach((C, i) => {
            const inn = p(lt, 0.1 + i * 0.05 + side * 0.12, 0.35, E.outBack);
            put(C.el, COLX[side], 560 + i * 66, clamp(inn * 2) * gone, lerp(0.7, 1, inn));
            put(C.num, COLX[side] - 62, 570 + i * 66, clamp(inn * 2) * gone);
          }),
        );
        heads.forEach((el, side) => put(el, COLX[side], 498, p(lt, 0.1, 0.3) * gone));

        const n = written(lt);
        const small = p(lt, TOTAL - 0.4, 0.5, E.inOut);
        const scroll = Math.max(0, (n - 10) * STEP);
        rows.forEach((R, i) => {
          const y = TOP + i * STEP - scroll;
          const o = y < 380 || y > 1700 ? 0 : clamp(n - i) * clamp((y - 440) / 60) * (1 - small);
          put(R.el, X, y + (1 - clamp(n - i)) * 20, o);
        });
        blocks.forEach((B, r) => {
          const y = TOP + r * N * STEP - scroll + 4;
          const o = y > 1700 || y + BLOCK < 460 ? 0 : clamp(n - r * N) * (1 - small);
          put(B.bracket, X + W + 12, y, o);
          B.bracket.style.clipPath = `inset(${Math.max(0, 452 - y).toFixed(0)}px 0 ${Math.max(0, y + BLOCK - 1560).toFixed(0)}px 0)`;
          put(B.tag, X + W + 40, Math.min(Math.max(y + 16, 470), y + BLOCK - 70), o);
        });
        counter.textContent = `Row ${Math.max(1, Math.ceil(n))}`;
        put(counter, 0, 1600, win(lt, WRITE + 0.1, TOTAL - 0.5, 0.25));

        put(mini, MX, TOP, small * out, lerp(1.2, 1, small));
        ranks.forEach((el, r) => put(el, MX - 76, TOP + r * (N * BAR + 3) + 30, p(lt, TOTAL + r * 0.03, 0.3) * out));
        const a = p(lt, TOTAL + 0.1, 0.4, E.outBack);
        put(all.bracket, MX + 432, TOP, clamp(a * 2) * out);
        put(all.tag, MX + 462, TOP + MINI / 2 - 28, clamp(a * 2) * out, lerp(0.6, 1, a));
        const u = p(lt, NOMATCH, 0.5, E.out);
        put(net, MX, NETY + (1 - u) * 60, u * out);
        const b = p(lt, NOMATCH + 0.35, 0.4, E.outBack);
        put(none.bracket, MX + 432, NETY, clamp(b * 2) * out);
        put(none.tag, MX + 462, NETY + N * BAR - 28, clamp(b * 2) * out, lerp(0.6, 1, b));
      },
      // Pops for the two lists, a tick for each row of the first block, a rising run as the
      // rest are written, a chime for the total and a knock for the No Match block.
      sounds(cue) {
        for (let i = 0; i < N; i++) cue(0.1 + i * 0.05, 'pop', penta(3 + i), 0.16, { pan: i % 2 ? 0.4 : -0.4 });
        for (let i = 0; i < N; i++) cue(WRITE + i * 0.11, 'tick', 1200 + i * 40, 0.16);
        cue(MORE, 'whoosh', 400, 0.22, { f2: 1800, dur: TOTAL - 0.6 - MORE });
        for (let r = 1; r < N; r++) cue(MORE + 0.3 + r * 0.28, 'pop', penta(r), 0.14);
        cue(TOTAL, 'note', penta(12), 0.4, { tau: 0.7 });
        cue(NOMATCH + 0.4, 'wood', 380, 0.3);
        cue(NOMATCH + 0.45, 'note', penta(7), 0.26, { tau: 0.5 });
      },
    };
  });
})();
