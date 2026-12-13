// Scene "outcome": a made-up Match Day result, read down the couple's list. A strip on
// top shows each partner's own list with a tick on the programs they could get. Under it
// a pointer reads the list: rows with a program out of reach are crossed out (or only
// dimmed, the way the app does it) and the first row left is ringed.
// Parameters: can ([[programs partner 1 can get], [partner 2's]], counted from 0), rows
// (the couple's list as [row, column] pairs), cross (false = dim only), preset (true = the
// ticks are already there), alone (true = ring what each would get alone and mark the
// trade), says ({ match, ask, fix }: a caption from each of those moments).
// Also PW.reachBoard, the strip and list, shared with the "tries" scene.
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const K = 0.6;
  const W = 760;
  const X = 160;
  const STEP = 96;
  const TOP = 840;
  const COLX = [170, 610];
  const RING = '0 0 0 5px var(--action)';
  const DEFAULT_ROWS = [
    [0, 0],
    [1, 0],
    [0, 2],
    [3, 1],
    [2, 0],
    [1, 1],
    [2, 1],
    [4, 4],
  ];

  /** The strip of two own lists and the couple's list. draw(state) places everything. */
  PW.reachBoard = (stage, world, ROWS = DEFAULT_ROWS) => {
    const P = world.PROGRAMS.map((list) => list.map((x) => x[0]).slice(0, 5));
    const cols = P.map((names, side) =>
      names.map((name) => {
        const el = kit.chip(stage, side, name, 'width:300px;height:42px;font-size:24px;box-sizing:border-box');
        const tick = h('span', {
          text: '✓',
          style:
            'position:absolute;left:-52px;top:3px;width:36px;height:36px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:24px;font-weight:600;display:flex;align-items:center;justify-content:center;transform:scale(0)',
        });
        el.append(tick);
        return { el, tick };
      }),
    );
    const heads = ['Me', 'You'].map((text) => {
      const el = h('div.abs.muted', { text, style: 'width:300px;text-align:center;font-size:30px;font-weight:600' });
      stage.append(el);
      return el;
    });
    const rows = ROWS.map(([r, c], i) => {
      const R = kit.row(stage, [P[0][r], P[1][c]], { k: K, w: W, num: i + 1, font: 32 });
      const strike = h('div', {
        style:
          'position:absolute;left:4%;top:50%;width:92%;height:4px;margin-top:-2px;border-radius:2px;background:var(--text);transform-origin:left center;transform:scaleX(0)',
      });
      R.el.append(strike);
      return { ...R, strike };
    });
    const ok = (can, [r, c]) => can[0].includes(r) && can[1].includes(c);
    return {
      P,
      ROWS,
      cols,
      ok,
      hit: (can) => ROWS.findIndex((row) => ok(can, row)),
      rowY: (i) => TOP + i * STEP,
      rowH: 148 * K,
      X,
      chipAt: (side, i) => ({ x: COLX[side], y: 548 + i * 50 }),
      /**
       * o: everything's opacity. can: who can get what. tick(side, i): 0 to 1. faded: how
       * far the programs out of reach have dimmed. list: the list's opacity. gone(i): how
       * far row i is struck out. cross: draw the line. ring(i), badge(i), solo(side, i).
       */
      draw({ o, can, tick, faded = 1, list = 1, gone, cross = true, ring, badge, solo }) {
        heads.forEach((el, side) => put(el, COLX[side], 498, o));
        cols.forEach((col, side) =>
          col.forEach(({ el, tick: t }, i) => {
            const inReach = can[side].includes(i);
            put(el, COLX[side], 548 + i * 50, o * (inReach ? 1 : lerp(1, 0.32, faded)));
            t.style.transform = `scale(${(inReach ? tick(side, i) : 0).toFixed(3)})`;
            el.style.boxShadow = solo?.(side, i) ? RING : 'none';
          }),
        );
        rows.forEach((R, i) => {
          const g = gone(i);
          const hit = ring(i);
          put(R.el, X, TOP + i * STEP, o * list * lerp(1, 0.3, g));
          R.strike.style.transform = `scaleX(${(cross ? g : 0).toFixed(3)})`;
          R.el.style.borderColor = hit ? 'var(--action)' : 'var(--glass-border)';
          R.pills.forEach((pill) => (pill.style.boxShadow = hit ? RING : 'none'));
          R.badge.style.transform = `scale(${badge(i).toFixed(3)})`;
        });
      },
    };
  };

  PW.scene('outcome', (world, params, { stage }) => {
    const CAN = params.can ?? [
      [0, 1, 2],
      [1, 4],
    ];
    const B = PW.reachBoard(stage, world, params.rows);
    const CROSS = params.cross ?? true;
    const SAYS = params.says ?? { match: 'First row left: your match.' };
    const STOP = B.hit(CAN);
    const SOLO = CAN.map((list) => Math.min(...list));
    const LEAD = params.preset ? 0 : 3.2;
    const MINE = params.preset ? 0 : 0.6;
    const YOURS = params.preset ? 0 : 1.8;
    const READ = LEAD + 0.8;
    const HIT = READ + 3.2;
    const ASK = HIT + 2.0;
    const FIX = ASK + 2.2;
    const length = SAYS.fix ? FIX + 2.2 : SAYS.ask ? ASK + 2.2 : HIT + 2.2;
    const AT = { match: HIT + 0.3, ask: ASK, fix: FIX };
    const keys = ['match', 'ask', 'fix'].filter((k) => SAYS[k]);
    const says = keys.map((k) => kit.line(stage, SAYS[k], 'font-size:50px;font-weight:700'));
    const pointer = h('div.abs', {
      style:
        'width:0;height:0;margin:-18px 0 0 0;border-left:30px solid var(--action);border-top:18px solid transparent;border-bottom:18px solid transparent',
    });
    const trade = h('div.abs.display', { text: '↓', style: 'font-size:54px;font-weight:700;color:var(--action)' });
    stage.append(pointer, trade);
    const mine = B.ROWS[STOP][0];
    const strikeAt = (i) => (i < STOP ? READ + ((i + 0.6) / STOP) * (HIT - READ) : HIT + 0.2 + (i - STOP) * 0.1);

    return {
      length,
      moments: { mine: MINE, yours: YOURS, read: READ, match: HIT, ask: ASK, fix: FIX },
      frame: [440, 1720],
      title: { word: 'Read down the list', sub: 'Cross out what is out of reach.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0, 0.35);
        B.draw({
          o: inn * out,
          can: CAN,
          tick: (side, i) =>
            params.preset ? 1 : p(lt, (side ? YOURS : MINE) + CAN[side].indexOf(i) * 0.25, 0.3, E.outBack),
          faded: params.preset ? 1 : p(lt, YOURS + 0.9, 0.4),
          list: params.preset ? 1 : p(lt, READ - 0.6, 0.4),
          gone: (i) => (B.ok(CAN, B.ROWS[i]) ? 0 : p(lt, strikeAt(i), 0.3)),
          cross: CROSS,
          ring: (i) => i === STOP && lt >= HIT,
          badge: (i) => (i === STOP ? p(lt, HIT, 0.3, E.outBack) : 0),
          solo: params.alone ? (side, i) => i === SOLO[side] && lt >= ASK : null,
        });
        const cur = STOP * p(lt, READ, HIT - READ, E.inOut);
        const shown = p(lt, READ - 0.5, 0.4) * (1 - p(lt, HIT + 0.6, 0.4));
        put(pointer, B.X - 50, B.rowY(cur) + B.rowH / 2, shown * out);
        // The trade: from the program I would get alone down to the one on the match row.
        const a = B.chipAt(0, SOLO[0]);
        const b = B.chipAt(0, mine);
        put(trade, a.x + 316, (a.y + b.y) / 2 - 12, params.alone && mine !== SOLO[0] ? p(lt, FIX, 0.4) * out : 0);
        says.forEach((el, k) => {
          const T = AT[keys[k]];
          const next = AT[keys[k + 1]] ?? Infinity;
          put(el, 0, 1640 + lerp(24, 0, p(lt, T, 0.4, E.out)), p(lt, T, 0.4) * (1 - p(lt, next - 0.3, 0.3)) * out);
        });
      },
      // A pop for each program in reach, a tick for each row read, wood on the match.
      sounds(cue) {
        if (!params.preset)
          CAN.forEach((list, side) =>
            list.forEach((_, k) => cue((side ? YOURS : MINE) + k * 0.25, 'pop', penta(4 + side * 2 + k), 0.22)),
          );
        for (let i = 0; i < STOP; i++) cue(strikeAt(i), 'tick', 1200, 0.14);
        cue(HIT, 'wood', 420, 0.3);
        [6, 8, 10].forEach((s, k) => cue(HIT + 0.3 + k * 0.05, 'note', penta(s), 0.3, { tau: 0.8 }));
        if (SAYS.ask) cue(ASK, 'pop', penta(7), 0.2);
        if (SAYS.fix) cue(FIX, 'pop', penta(5), 0.2);
      },
    };
  });
})();
