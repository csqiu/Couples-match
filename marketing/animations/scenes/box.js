// Scene "box": a 2 x 2 grid. Rows are the first partner's two programs, columns the
// second partner's. The two pairs in question light up; if both are possible, each
// partner can get either program, so the corner pair is possible too, and it is already
// higher on the list.
// Parameters: says (the four lines under the grid, in order), after (the closing line),
// corner ([row, column] of the pair that is higher on the list, default [1, 0]; the two
// pairs in question are the ones next to it), ticks (false leaves the headers unticked).
(() => {
  const { h, put, p, E, lerp, clamp, win, penta, kit } = PW;
  const CX = [390, 710];
  const CY = [720, 960];
  const CW = 300;
  const CH = 220;

  PW.scene('box', (world, params, { stage }) => {
    const length = 17.5;
    const GRID = 0.4;
    const PAIRS = 2.3;
    const ROWS = 4.3;
    const COLS = 7.6;
    const CORNER = 10.7;
    const ABOVE = 12.9;
    const MATCH = 15.4;
    const P = world.PROGRAMS.map((list) => list.map((x) => x[0]));
    const [cr, cc] = params.corner ?? [1, 0];
    const ticks = params.ticks ?? true;
    const pairAt = (r, c) => [P[0][r], P[1][c]];
    const names = { top: pairAt(cr, cc), a: pairAt(1 - cr, cc), b: pairAt(cr, 1 - cc) };
    const says = params.says ?? [
      'Say both pairs are possible.',
      `Partner 1 can get ${P[0][0]} or ${P[0][1]}.`,
      `Partner 2 can get ${P[1][0]} or ${P[1][1]}.`,
      `Then ${names.top.join(' + ')} is possible too.`,
    ];
    const sideLabels = ['Partner 1', 'Partner 2'].map((text, side) => {
      const el = h(`div.abs.c${side + 1}`, {
        text,
        style: `width:${side ? 620 : 270}px;text-align:center;font-size:34px;font-weight:600`,
      });
      stage.append(el);
      return el;
    });
    const tick = () =>
      h('span', {
        text: '✓',
        style:
          'position:absolute;right:-14px;top:-14px;width:48px;height:48px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:30px;display:flex;align-items:center;justify-content:center;transform:scale(0)',
      });
    const heads = [0, 1].map((side) =>
      [0, 1].map((i) => {
        const el = kit.chip(stage, side, P[side][i], `width:${side ? CW : 270}px;height:84px;font-size:36px`);
        const mark = tick();
        el.append(mark);
        return { el, mark };
      }),
    );
    const cells = [];
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 2; c++) {
        const el = h(
          'div.abs.glass',
          {
            style: `width:${CW}px;height:${CH}px;border-radius:40px;border:5px solid var(--glass-border);box-sizing:border-box`,
          },
          h('div', {
            text: `${P[0][r]} + ${P[1][c]}`,
            style: 'position:absolute;left:0;right:0;top:138px;text-align:center;font-size:31px;font-weight:600',
          }),
        );
        stage.append(el);
        cells.push({
          r,
          c,
          el,
          pair: kit.pair(stage, 72),
          asked: (r === cr) !== (c === cc),
          corner: r === cr && c === cc,
        });
      }
    const lines = says.map((text) => kit.line(stage, text, 'font-size:46px'));
    const list = [
      kit.row(stage, names.top, { k: 0.62, num: 1 }),
      kit.row(stage, names.a, { k: 0.62 }),
      kit.row(stage, names.b, { k: 0.62 }),
    ];
    const more = h('div.abs.muted', { text: '⋮', style: 'left:0;width:1080px;text-align:center;font-size:44px' });
    stage.append(more);
    const after = kit.line(stage, params.after ?? 'They match there. Every time.', 'font-size:54px;font-weight:700');
    const LISTY = [1330, 1480, 1584];
    const STARTS = [PAIRS, ROWS, COLS, CORNER];

    return {
      length,
      moments: { grid: GRID, pairs: PAIRS, rows: ROWS, cols: COLS, corner: CORNER, above: ABOVE, match: MATCH },
      frame: [470, 1800],
      title: { word: 'Look closer', sub: 'When would that choice come up?' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, GRID - 0.2, 0.5, E.out);
        put(sideLabels[0], 80, 648, inn * out);
        put(sideLabels[1], CX[0], 540, inn * out);
        heads.forEach((list2, side) =>
          list2.forEach(({ el, mark }, i) => {
            const u = p(lt, GRID + i * 0.12 + side * 0.2, 0.45, E.outBack);
            const T = (side ? COLS : ROWS) + 0.2 + i * 0.5;
            const bump = 1 + (ticks ? 0.08 : 0) * Math.sin(clamp((lt - T) / 0.4) * Math.PI);
            if (side) put(el, CX[i], 606, clamp(u * 2) * out, lerp(0.7, 1, u) * bump);
            else put(el, 80, CY[i] + 68, clamp(u * 2) * out, lerp(0.7, 1, u) * bump);
            mark.style.transform = `scale(${(ticks ? p(lt, T, 0.3, E.outBack) : 0).toFixed(3)})`;
          }),
        );
        cells.forEach((K) => {
          const u = p(lt, GRID + 0.4 + (K.r + K.c) * 0.12, 0.45, E.out);
          // Dim at first; the two pairs in question light up, then everything in the box
          // turns out to be possible, and the corner stands out.
          const asked = K.asked ? p(lt, PAIRS + K.r * 0.5, 0.35) : 0;
          const all = p(lt, COLS + 1.4, 0.5);
          const corner = K.corner ? p(lt, CORNER, 0.4) : 0;
          const lit = Math.max(asked, corner);
          const o = lerp(lerp(0.4, 0.8, all), 1, lit);
          const pulse =
            1 +
            0.07 * Math.sin(clamp((lt - PAIRS - K.r * 0.5) / 0.45) * Math.PI) * (K.asked ? 1 : 0) +
            0.1 * Math.sin(clamp((lt - CORNER) / 0.6) * Math.PI) * (K.corner ? 1 : 0);
          K.el.style.borderColor =
            corner > 0.5 ? 'var(--action)' : asked > 0.5 ? 'var(--plum-deep)' : 'var(--glass-border)';
          put(K.el, CX[K.c], CY[K.r], u * o * out, lerp(0.85, 1, u) * pulse);
          K.pair.at(CX[K.c] + CW / 2, CY[K.r] + 80, 0.5, u * o * out, pulse);
        });
        lines.forEach((el, i) => {
          const end = i < 3 ? STARTS[i + 1] - 0.15 : length + 1;
          put(el, 0, 1218, win(lt, STARTS[i], end, 0.3) * out);
        });
        list.forEach((R, i) => {
          const u = p(lt, ABOVE + (i ? 0.35 + i * 0.12 : 0), 0.5, E.out);
          put(R.el, 540 - R.w / 2, LISTY[i] + (1 - u) * 24, u * (i ? 0.6 : 1) * out);
        });
        put(more, 0, 1422, p(lt, ABOVE + 0.4, 0.4) * 0.8 * out);
        const hit = lt > MATCH;
        list[0].el.style.borderColor = hit ? 'var(--action)' : 'var(--glass-border)';
        list[0].badge.style.transform = `scale(${p(lt, MATCH, 0.35, E.outBack).toFixed(3)})`;
        const u = p(lt, MATCH + 0.2, 0.45, E.out);
        put(after, 0, 1706 + lerp(24, 0, u), u * out);
      },
      // The grid pops in, each step ticks, the corner and the match chime.
      sounds(cue) {
        cue(GRID, 'whoosh', 600, 0.14, { f2: 1400, dur: 0.6 });
        for (let d = 0; d < 3; d++) cue(GRID + 0.6 + d * 0.12, 'pop', penta(3 + d), 0.18);
        cue(PAIRS, 'wood', 420, 0.28);
        cue(PAIRS + 0.5, 'wood', 470, 0.28);
        (ticks ? [ROWS, COLS] : []).forEach((T, side) =>
          [0, 1].forEach((i) => cue(T + 0.2 + i * 0.5, 'tick', 1100 + i * 200, 0.22, { pan: side ? 0.3 : -0.3 })),
        );
        cue(CORNER, 'note', penta(6), 0.42, { tau: 0.7 });
        cue(CORNER + 0.08, 'pop', penta(9), 0.24);
        cue(ABOVE, 'whoosh', 900, 0.12, { f2: 500, dur: 0.5 });
        cue(MATCH, 'note', penta(7), 0.46, { tau: 0.7 });
        cue(MATCH + 0.08, 'note', penta(10), 0.4, { tau: 0.9 });
      },
    };
  });
})();
