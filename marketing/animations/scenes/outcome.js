// Scene "outcome": make up a Match Day result and read the list. On top, each partner's
// own list with a tick on the programs they could get. Under it the couple's list: a
// pointer reads down, rows with a program out of reach are crossed out (or only dimmed,
// the way the app does it) and the first row left is ringed.
// Parameters: can ([[programs partner 1 can get], [partner 2's]], counted from 0), rows
// (the couple's list as [row, column] pairs), cross (false = dim only), alone (true = ring
// the program each would get alone), says (three captions: at match, ask and fix).
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const K = 0.5;
  const W = 660;
  const X = 210;
  const STEP = 82;
  const TOP = 930;
  const COLX = [150, 610];

  PW.scene('outcome', (world, params, { stage }) => {
    const P = world.PROGRAMS.map((list) => list.map((x) => x[0]).slice(0, 5));
    const CAN = params.can ?? [
      [0, 1, 2],
      [1, 4],
    ];
    const ROWS = params.rows ?? [
      [0, 0],
      [1, 0],
      [0, 2],
      [3, 1],
      [2, 0],
      [1, 1],
      [2, 1],
      [4, 4],
    ];
    const CROSS = params.cross ?? true;
    const ALONE = params.alone ?? false;
    const SAYS = params.says ?? [
      'The first row left is your match.',
      'Is this what you would want?',
      'If not, fix it now.',
    ];
    const ok = ([r, c]) => CAN[0].includes(r) && CAN[1].includes(c);
    const STOP = ROWS.findIndex(ok);
    const SOLO = CAN.map((list) => Math.min(...list));
    const MINE = 0.6;
    const YOURS = 1.8;
    const READ = 4.0;
    const HIT = 7.0;
    const ASK = 9.0;
    const FIX = 12.0;
    const length = 15;
    const ring = '0 0 0 5px var(--action)';

    const cols = P.map((names, side) =>
      names.map((name) => {
        const el = kit.chip(stage, side, name, 'width:320px;height:50px;font-size:26px;box-sizing:border-box');
        const tick = h('span', {
          text: '✓',
          style:
            'position:absolute;left:-58px;top:5px;width:40px;height:40px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:26px;font-weight:600;display:flex;align-items:center;justify-content:center;transform:scale(0)',
        });
        el.append(tick);
        return { el, tick };
      }),
    );
    const heads = ['Me', 'You'].map((text, side) => {
      const el = h('div.abs.muted', {
        text,
        style: `width:320px;text-align:center;font-size:32px;font-weight:600`,
      });
      stage.append(el);
      return { el, x: COLX[side] };
    });
    const rows = ROWS.map(([r, c], i) => {
      const R = kit.row(stage, [P[0][r], P[1][c]], { k: K, w: W, num: i + 1, font: 28 });
      const strike = h('div', {
        style:
          'position:absolute;left:4%;top:50%;width:92%;height:4px;margin-top:-2px;border-radius:2px;background:var(--fg, #222);transform-origin:left center;transform:scaleX(0)',
      });
      R.el.append(strike);
      return { ...R, strike };
    });
    const pointer = h('div.abs', {
      style:
        'width:0;height:0;margin:-16px 0 0 0;border-left:28px solid var(--action);border-top:16px solid transparent;border-bottom:16px solid transparent',
    });
    stage.append(pointer);
    const says = SAYS.map((text) => kit.line(stage, text, 'font-size:50px;font-weight:700'));
    const AT = [HIT + 0.3, ASK, FIX];

    return {
      length,
      moments: { mine: MINE, yours: YOURS, read: READ, match: HIT, ask: ASK, fix: FIX },
      frame: [440, 1720],
      title: { word: 'Make up a result', sub: 'Pretend it is Match Day.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0, 0.35);
        heads.forEach((H) => put(H.el, H.x, 516, inn * out));
        cols.forEach((col, side) => {
          const T = side ? YOURS : MINE;
          const done = p(lt, T + 0.9, 0.4);
          col.forEach(({ el, tick }, i) => {
            const can = CAN[side].includes(i);
            const k = CAN[side].indexOf(i);
            put(el, COLX[side], 570 + i * 62, inn * (can ? 1 : lerp(1, 0.35, done)) * out);
            tick.style.transform = `scale(${(can ? p(lt, T + k * 0.25, 0.3, E.outBack) : 0).toFixed(3)})`;
            el.style.boxShadow = ALONE && i === SOLO[side] && lt >= ASK ? ring : 'none';
          });
        });
        const cur = STOP * p(lt, READ, HIT - READ, E.inOut);
        const shown = p(lt, READ - 0.6, 0.4);
        rows.forEach((R, i) => {
          const hit = i === STOP && lt >= HIT;
          const gone = !ok(ROWS[i])
            ? p(lt, i < STOP ? READ + ((i + 0.6) / STOP) * (HIT - READ) : HIT + 0.2 + (i - STOP) * 0.1, 0.3)
            : 0;
          put(R.el, X, TOP + i * STEP, shown * lerp(1, 0.32, gone) * out);
          R.strike.style.transform = `scaleX(${(CROSS ? gone : 0).toFixed(3)})`;
          R.el.style.borderColor = hit ? 'var(--action)' : 'var(--glass-border)';
          R.pills.forEach((pill) => (pill.style.boxShadow = hit ? ring : 'none'));
          R.badge.style.transform = `scale(${(i === STOP ? p(lt, HIT, 0.3, E.outBack) : 0).toFixed(3)})`;
        });
        put(pointer, X - 46, TOP + cur * STEP + (148 * K) / 2, shown * (1 - p(lt, HIT + 0.6, 0.4)) * out);
        says.forEach((el, k) => {
          const next = AT[k + 1] ?? Infinity;
          const o = p(lt, AT[k], 0.4) * (1 - p(lt, next - 0.3, 0.3));
          put(el, 0, 1612 + lerp(24, 0, p(lt, AT[k], 0.4, E.out)), o * out);
        });
      },
      // Ticks for each program in reach, a tick for each row read, wood on the match.
      sounds(cue) {
        CAN.forEach((list, side) =>
          list.forEach((_, k) => cue((side ? YOURS : MINE) + k * 0.25, 'pop', penta(4 + side * 2 + k), 0.22)),
        );
        for (let i = 0; i < STOP; i++) cue(READ + ((i + 0.6) / STOP) * (HIT - READ), 'tick', 1200, 0.14);
        cue(HIT, 'wood', 420, 0.3);
        [6, 8, 10].forEach((s, k) => cue(HIT + 0.3 + k * 0.05, 'note', penta(s), 0.3, { tau: 0.8 }));
        cue(ASK, 'pop', penta(7), 0.2);
        cue(FIX, 'pop', penta(5), 0.2);
      },
    };
  });
})();
