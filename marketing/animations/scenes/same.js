// Scene "same": the written-out list gives each partner what they would get alone. On top,
// each partner's own list with the program they would match at ringed. Under it the match
// reads down the couple's list and stops at the row with those same two programs.
// Parameters: solo ([row, column]: the program each partner gets, counted from 0), says,
// own, list (the two labels).
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;
  const K = 0.6;
  const W = 680;
  const X = 200;
  const STEP = 96;
  const MID = 1250;

  PW.scene('same', (world, params, { stage }) => {
    const { N, PROGRAMS } = world;
    const P = PROGRAMS.map((list) => list.map((x) => x[0]));
    const SOLO = params.solo ?? [2, 1];
    const STOP = SOLO[0] * N + SOLO[1];
    const RING = 0.9;
    const SCAN = 1.2;
    const HIT = 3.0;
    const length = 5.2;
    const COLX = [150, 610];
    const label = (text) => {
      const el = h('div.abs.muted', {
        text,
        style: 'left:0;width:1080px;text-align:center;font-size:34px;font-weight:600',
      });
      stage.append(el);
      return el;
    };
    const own = label(params.own ?? 'On your own');
    const list = label(params.list ?? 'With this list');
    const cols = P.map((names, side) =>
      names.map((name) => kit.chip(stage, side, name, 'width:320px;height:44px;font-size:24px;box-sizing:border-box')),
    );
    const rows = [];
    for (let i = 0; i <= STOP + 2; i++)
      rows.push(kit.row(stage, [P[0][Math.floor(i / N)], P[1][i % N]], { k: K, w: W, num: i + 1, font: 30 }));
    const pointer = h('div.abs', {
      style:
        'width:0;height:0;margin:-18px 0 0 0;border-left:30px solid var(--action);border-top:18px solid transparent;border-bottom:18px solid transparent',
    });
    stage.append(pointer);
    const says = kit.line(stage, params.says ?? 'Same result.', 'font-size:76px;font-weight:700');
    const ring = '0 0 0 5px var(--action)';

    return {
      length,
      moments: { scan: SCAN, hit: HIT },
      frame: [440, 1700],
      title: { word: 'Like going solo', sub: 'This list works the same as applying alone.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0, 0.35);
        put(own, 0, 486, inn * out);
        put(list, 0, 1092, inn * out);
        cols.forEach((col, side) =>
          col.forEach((el, i) => {
            // Programs above the one they get were full; the one they get is ringed.
            const past = i < SOLO[side] ? p(lt, 0.3 + i * 0.15, 0.25) : 0;
            const got = i === SOLO[side] && lt > RING;
            put(el, COLX[side], 540 + i * 52, inn * lerp(1, 0.35, past) * out);
            el.style.textDecoration = past > 0.5 ? 'line-through' : 'none';
            el.style.boxShadow = got ? ring : 'none';
          }),
        );
        const cur = STOP * p(lt, SCAN, HIT - SCAN, E.inOut);
        rows.forEach((R, i) => {
          const y = MID + (i - cur) * STEP;
          const hit = i === STOP && lt >= HIT;
          const o = clamp(1 - (Math.abs(y - MID) - 100) / 70) * (i < STOP || hit || lt < HIT ? 1 : 0.5);
          put(R.el, X, y, inn * o * (i < STOP ? lerp(1, 0.45, clamp(cur - i)) : 1) * out);
          R.el.style.borderColor = hit ? 'var(--action)' : 'var(--glass-border)';
          R.pills.forEach((pill) => (pill.style.boxShadow = hit ? ring : 'none'));
          R.badge.style.transform = `scale(${(i === STOP ? p(lt, HIT, 0.3, E.outBack) : 0).toFixed(3)})`;
        });
        put(pointer, X - 50, MID + (148 * K) / 2, inn * out);
        put(says, 0, 1500 + lerp(30, 0, p(lt, HIT + 0.3, 0.4, E.out)), p(lt, HIT + 0.3, 0.4) * out);
      },
      // The rows tick past, the match lands, and a chord for "same".
      sounds(cue) {
        cue(RING, 'pop', penta(6), 0.24);
        cue(RING + 0.08, 'pop', penta(8), 0.24);
        for (let i = 0; i < 10; i++) cue(SCAN + 0.2 + (i * (HIT - SCAN - 0.3)) / 10, 'tick', 1300, 0.12);
        cue(HIT, 'wood', 420, 0.3);
        [6, 8, 10].forEach((s, k) => cue(HIT + 0.3 + k * 0.05, 'note', penta(s), 0.34, { tau: 0.8 }));
      },
    };
  });
})();
