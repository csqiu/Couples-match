// Scene "choice": the top of the written-out list and one row from far down it where the
// two programs are close. That row moves up. Two cards say what that means, the rows that
// stayed get a lock and the moved one a "You chose this" tag, then the logo.
// Parameters: top (rows shown from the top), moved ([row, column]), to (the place it moves
// to), cards ([[small, big], [small, big]]), tag, says, point.
(() => {
  const { h, put, p, E, lerp, win, clamp, penta, kit, logo } = PW;
  const K = 0.74;
  const W = 700;
  const X = 56;
  const STEP = 124;
  const TOP = 520;

  PW.scene('choice', (world, params, { stage }) => {
    const { N } = world;
    const MOVE = 1.8;
    const ALONE = 5.0;
    const UNLESS = 7.8;
    const CHOSE = 10.2;
    const POINT = 15;
    const length = 17.3;
    const SHOWN = params.top ?? 3;
    const [mr, mc] = params.moved ?? [2, 0];
    const TO = (params.to ?? 2) - 1;
    const opts = (num) => ({ k: K, w: W, num, font: 32 });
    const lock = (R) => {
      const el = h(
        'span',
        {
          style: `position:absolute;right:${22 * K}px;top:${44 * K}px;width:40px;height:50px;opacity:0;transform:scale(0.8)`,
        },
        [
          h('i', {
            style:
              'position:absolute;left:8px;top:0;width:24px;height:26px;border:5px solid var(--muted);border-bottom:0;border-radius:14px 14px 0 0;box-sizing:border-box',
          }),
          h('i', {
            style: 'position:absolute;left:0;top:20px;width:40px;height:30px;border-radius:8px;background:var(--muted)',
          }),
        ],
      );
      R.el.append(el);
      return el;
    };
    const rows = Array.from({ length: SHOWN }, (_, i) => {
      const R = PW.mileRow(stage, world, 0, i, opts(i + 1));
      return { ...R, lock: lock(R) };
    });
    const moved = PW.mileRow(stage, world, mr, mc, opts(mr * N + mc + 1));
    moved.el.style.zIndex = 3;
    const dots = h('div.abs.muted', { text: '⋮', style: `width:${W}px;text-align:center;font-size:60px` });
    const tag = h('div.abs.pill', {
      text: params.tag ?? 'You chose this',
      style:
        'z-index:4;padding:10px 20px;font-size:28px;white-space:nowrap;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
    });
    stage.append(dots, tag);
    const cards = (
      params.cards ?? [
        ['No rows moved', 'Same as on your own'],
        ['A row moved up', 'Closer to your partner'],
      ]
    ).map(([small, big]) => {
      const el = h(
        'div.abs.glass',
        {
          style:
            'width:450px;height:300px;border-radius:40px;border:4px solid var(--glass-border);box-sizing:border-box;padding:38px 34px;text-align:center',
        },
        [
          h('div.muted', { text: small, style: 'font-size:32px;font-weight:600' }),
          h('div.display', { text: big, style: 'margin-top:26px;font-size:54px;font-weight:700;line-height:1.12' }),
        ],
      );
      stage.append(el);
      return el;
    });
    const says = kit.line(
      stage,
      params.says ?? 'No sacrifice unless you chose it.',
      'left:90px;width:900px;font-size:66px;font-weight:700;line-height:1.15;text-wrap:balance',
    );
    const mark = h('div.abs', { style: 'left:0;width:1080px;display:flex;justify-content:center' }, logo(120));
    stage.append(mark);
    const point = kit.line(stage, params.point ?? "That's the point.", 'font-size:60px;font-weight:600');
    const Y = (slot) => TOP + slot * STEP;
    const H = 148 * K;

    return {
      length,
      moments: { move: MOVE, alone: ALONE, unless: UNLESS, chose: CHOSE, point: POINT },
      frame: [440, 1600],
      title: { word: 'Then, your call', sub: 'A row moves only to bring you closer.' },
      render(lt) {
        const out = 1 - p(lt, POINT - 0.2, 0.4);
        const m = p(lt, MOVE, 0.9, E.inOut);
        const lift = Math.sin(m * Math.PI);
        const locked = p(lt, CHOSE + 0.2, 0.4);
        rows.forEach((R, i) => {
          const inn = p(lt, 0.1 + i * 0.08, 0.4, E.out);
          const slot = i + (i >= TO ? p(lt, MOVE + 0.35, 0.4, E.inOut) : 0);
          R.num.textContent = i >= TO && m > 0.6 ? i + 2 : i + 1;
          put(R.el, X, Y(slot) + (1 - inn) * 30, inn * out);
          put(R.miles, X + W + 18, Y(slot) + H / 2 - 26, inn * out);
          R.lock.style.opacity = locked.toFixed(3);
        });
        const inn = p(lt, 0.5, 0.4, E.out);
        const slot = lerp(SHOWN + 1, TO, m);
        moved.num.textContent = m > 0.6 ? TO + 1 : mr * N + mc + 1;
        put(moved.el, X + lift * 40, Y(slot) + (1 - inn) * 30, inn * out, 1 + lift * 0.04);
        put(moved.miles, X + W + 18 + lift * 40, Y(slot) + H / 2 - 26, inn * out);
        moved.el.style.borderColor = lt > MOVE + 0.9 ? 'var(--action)' : 'var(--glass-border)';
        put(dots, X, Y(lerp(SHOWN, SHOWN + 1, m)) + 4, p(lt, 0.4, 0.4) * out);
        const t = p(lt, CHOSE + 0.4, 0.4, E.outBack);
        put(tag, X + 96, Y(TO) - 30, clamp(t * 2) * out, lerp(0.6, 1, t));
        cards.forEach((el, i) => {
          const at = i ? UNLESS : ALONE;
          const u = p(lt, at + 0.1, 0.45, E.out);
          put(el, 70 + i * 490, 1180 + (1 - u) * 40, u * (1 - p(lt, CHOSE - 0.15, 0.3)));
        });
        put(says, 0, 1230 + lerp(30, 0, p(lt, CHOSE + 0.3, 0.4, E.out)), win(lt, CHOSE + 0.3, POINT - 0.2, 0.3));
        const g = p(lt, POINT + 0.2, 0.5, E.out);
        const end = 1 - p(lt, length - 0.05, 0.3);
        put(mark, 0, 800 + lerp(30, 0, g), g * end);
        put(point, 0, 990, p(lt, POINT + 0.6, 0.4) * end);
      },
      // The row lifts and lands, a note for each card, locks click shut, then the logo's chord.
      sounds(cue) {
        cue(MOVE, 'tick', 1500, 0.22);
        cue(MOVE + 0.05, 'whoosh', 500, 0.2, { f2: 1500, dur: 0.8 });
        cue(MOVE + 0.88, 'wood', 420, 0.3);
        cue(MOVE + 0.95, 'note', penta(7), 0.36, { tau: 0.7 });
        cue(ALONE + 0.1, 'pop', penta(5), 0.24);
        cue(UNLESS + 0.1, 'pop', penta(7), 0.24);
        rows.forEach((R, i) => cue(CHOSE + 0.2 + i * 0.12, 'tick', 900, 0.2));
        cue(CHOSE + 0.4, 'note', penta(9), 0.34, { tau: 0.7 });
        [0, 2, 3].forEach((s, k) => cue(POINT + 0.2 + k * 0.045, 'note', penta(s), 0.34, { tau: 0.9 }));
      },
    };
  });
})();
