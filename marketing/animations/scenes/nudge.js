// Scene "nudge": the top of the written-out list, and one row from far down it where the
// two programs are close together. That row moves up; the rows that did not move are
// ticked ("same as on your own") and the one that did is marked as the couple's choice.
// Hides the shared cast while it plays.
// Parameters: top (how many rows from the top, default 3), moved ([row, column] of the row
// that moves up), to (the place it moves to, default 2), tag, says (the five captions).
(() => {
  const { h, put, p, E, lerp, win, penta, kit } = PW;
  const K = 0.74;
  const W = 700;
  const X = 56;
  const STEP = 124;
  const TOP = 540;

  PW.scene('nudge', (world, params, { stage }) => {
    const { N, PROGRAMS } = world;
    const MOVE = 1.6;
    const ALONE = 5.5;
    const UNLESS = 9;
    const CHOICE = 13;
    const POINT = 17.5;
    const length = 20.5;
    const SHOWN = params.top ?? 3;
    const [mr, mc] = params.moved ?? [2, 0];
    const TO = (params.to ?? 2) - 1;
    const name = (r, c) => [PROGRAMS[0][r][0], PROGRAMS[1][c][0]];
    const make = (r, c) => {
      const K2 = world.tok(r, c);
      const R = kit.row(stage, name(r, c), { k: K, w: W, num: r * N + c + 1, font: 32 });
      const miles = h('div.abs.pill', {
        text: world.milesText(K2.mi),
        style: `padding:8px 18px;font-size:28px;white-space:nowrap;color:var(--band-${K2.band});background:color-mix(in srgb, var(--band-${K2.band}) 13%, transparent)`,
      });
      stage.append(miles);
      return { ...R, miles, num: R.el.firstChild, was: r * N + c + 1 };
    };
    const rows = Array.from({ length: SHOWN }, (_, i) => make(0, i));
    const moved = make(mr, mc);
    moved.el.style.zIndex = 3;
    const dots = h('div.abs.muted', { text: '⋮', style: `width:${W}px;text-align:center;font-size:60px` });
    const tag = h('div.abs.pill', {
      text: params.tag ?? 'Your choice',
      style:
        'z-index:4;padding:10px 20px;font-size:26px;white-space:nowrap;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
    });
    stage.append(dots, tag);
    const says = (
      params.says ?? [
        'Moved up: closer together.',
        'Rows that stay put: same as on your own.',
        'A row moves only to bring you closer.',
        'Every trade is one you chose.',
        'That is couples matching with Pairwise.',
      ]
    ).map((text) =>
      kit.line(stage, text, 'left:90px;width:900px;font-size:58px;font-weight:700;line-height:1.15;text-wrap:balance'),
    );
    const WHEN = [MOVE + 0.9, ALONE, UNLESS, CHOICE, POINT, length + 1];
    const Y = (slot) => TOP + slot * STEP;
    const H = 148 * K;

    return {
      length,
      moments: { move: MOVE, alone: ALONE, unless: UNLESS, choice: CHOICE, point: POINT },
      frame: [470, 1560],
      title: { word: 'Then, your call', sub: 'A row moves only when you want it to.' },
      token(K2, lt, st) {
        st.o *= 1 - win(lt, 0, length, 0.3);
      },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const m = p(lt, MOVE, 0.9, E.inOut);
        const lift = Math.sin(m * Math.PI);
        // The rows the moved one passes each step down a place.
        rows.forEach((R, i) => {
          const inn = p(lt, 0.1 + i * 0.08, 0.4, E.out);
          const slot = i + (i >= TO ? p(lt, MOVE + 0.35, 0.4, E.inOut) : 0);
          R.num.textContent = i >= TO && m > 0.6 ? i + 2 : i + 1;
          put(R.el, X, Y(slot) + (1 - inn) * 30, inn * out);
          put(R.miles, X + W + 18, Y(slot) + H / 2 - 24, inn * out);
          const tick = p(lt, ALONE + 0.3 + i * 0.25, 0.35, E.outBack);
          R.badge.style.transform = `scale(${tick.toFixed(3)})`;
        });
        const inn = p(lt, 0.5, 0.4, E.out);
        const slot = lerp(SHOWN + 1, TO, m);
        moved.num.textContent = m > 0.6 ? TO + 1 : moved.was;
        put(moved.el, X + lift * 40, Y(slot) + (1 - inn) * 30, inn * out, 1 + lift * 0.04);
        put(moved.miles, X + W + 18 + lift * 40, Y(slot) + H / 2 - 24, inn * out);
        moved.el.style.borderColor = lt > MOVE + 0.9 ? 'var(--action)' : 'var(--glass-border)';
        put(dots, X, Y(lerp(SHOWN, SHOWN + 1, m)) + 4, p(lt, 0.4, 0.4) * out);
        const t = p(lt, CHOICE + 0.3, 0.4, E.outBack);
        put(
          tag,
          X + W + 30 + moved.miles.offsetWidth,
          Y(TO) + H / 2 - 26,
          (t > 0 ? 1 : 0) * Math.min(1, t * 2) * out,
          lerp(0.6, 1, t),
        );
        says.forEach((el, i) => put(el, 0, 1230, win(lt, WHEN[i] + 0.15, WHEN[i + 1] - 0.05, 0.3) * out));
      },
      // The row lifts and lands, a tick for each row that stayed, then soft notes for the captions.
      sounds(cue) {
        cue(MOVE, 'tick', 1500, 0.22);
        cue(MOVE + 0.05, 'whoosh', 500, 0.2, { f2: 1500, dur: 0.8 });
        cue(MOVE + 0.88, 'wood', 420, 0.3);
        cue(MOVE + 0.95, 'note', penta(7), 0.36, { tau: 0.7 });
        rows.forEach((R, i) => cue(ALONE + 0.3 + i * 0.25, 'pop', penta(5 + i), 0.22));
        cue(UNLESS + 0.15, 'pop', 520, 0.22);
        cue(CHOICE + 0.3, 'note', penta(9), 0.36, { tau: 0.7 });
        cue(POINT + 0.15, 'note', penta(10), 0.3, { tau: 0.9 });
      },
    };
  });
})();
