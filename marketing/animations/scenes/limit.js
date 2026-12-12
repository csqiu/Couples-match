// Scene "limit": a rank list holds at most 300 rows. A big "300", then a table of how many
// rows a couple needs for a given number of programs each: every pair plus the No Match
// rows, (yours + 1) x (theirs + 1) - 1. The cells over the limit turn red.
// Parameters: limit, sizes (the program counts on both sides of the table), most, over, small.
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;
  const CW = 150;
  const CH = 104;
  const X0 = 230;
  const Y0 = 790;

  PW.scene('limit', (world, params, { stage }) => {
    const LIMIT = params.limit ?? 300;
    const SIZES = params.sizes ?? [5, 10, 15, 20, 25];
    const CAP = 1.8;
    const TABLE = 4.5;
    const OVER = 7.9;
    const length = 12.2;
    const need = (a, b) => (a + 1) * (b + 1) - 1;
    const big = kit.line(stage, String(LIMIT), 'font-size:320px;font-weight:700;line-height:1');
    const most = kit.line(stage, params.most ?? 'rows at most', 'font-size:64px;font-weight:600');
    const axis = (text) => {
      const el = h('div.abs.muted', { text, style: 'width:400px;text-align:center;font-size:32px;font-weight:600' });
      stage.append(el);
      return el;
    };
    const across = axis('Your partner’s programs');
    const down = axis('Your programs');
    const head = (text) => {
      const el = h('div.abs.mono', {
        text,
        style: `width:${CW}px;height:${CH}px;line-height:${CH}px;text-align:center;font-size:40px;font-weight:600;color:var(--plum-deep)`,
      });
      stage.append(el);
      return el;
    };
    const tops = SIZES.map((n) => head(n));
    const sides = SIZES.map((n) => head(n));
    const cells = [];
    SIZES.forEach((a, i) =>
      SIZES.forEach((b, j) => {
        const el = h('div.abs.glass.mono', {
          text: need(a, b),
          style: `width:${CW - 12}px;height:${CH - 12}px;line-height:${CH - 18}px;border-radius:24px;border:3px solid var(--glass-border);box-sizing:border-box;text-align:center;font-size:40px;font-weight:600`,
        });
        stage.append(el);
        cells.push({ el, i, j, over: need(a, b) > LIMIT });
      }),
    );
    const formula = h('div.abs.mono', {
      text: '(yours + 1) × (theirs + 1) − 1',
      style: 'left:0;width:1080px;text-align:center;font-size:40px;font-weight:600',
    });
    const why = h('div.abs.muted', {
      text: 'Every pair, plus the No Match rows.',
      style: 'left:0;width:1080px;text-align:center;font-size:34px;font-weight:500',
    });
    stage.append(formula, why);
    let fits = 1;
    while (need(fits + 1, fits + 1) <= LIMIT) fits++;
    const over = kit.line(
      stage,
      params.over ?? `Over ${LIMIT}, some rows have to go.`,
      'font-size:56px;font-weight:700',
    );
    const small = h('div.abs.muted', {
      text:
        params.small ??
        `${fits} programs each fits (${need(fits, fits)} rows). ${fits + 1} each does not (${need(fits + 1, fits + 1)}).`,
      style: 'left:0;width:1080px;text-align:center;font-size:34px;font-weight:500',
    });
    stage.append(small);
    const RED = 'var(--band-apart)';

    return {
      length,
      moments: { cap: CAP, table: TABLE, over: OVER },
      frame: [440, 1720],
      title: { n: 1, word: 'A limit', sub: 'The list can only be so long.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const gone = 1 - p(lt, TABLE - 0.3, 0.35);
        const b = p(lt, CAP, 0.5, E.outBack);
        put(big, 0, 660, clamp(b * 2) * gone, lerp(0.7, 1, b));
        put(most, 0, 1010, p(lt, CAP + 0.4, 0.4) * gone);
        const t = p(lt, TABLE, 0.4);
        put(across, 230 + (SIZES.length * CW) / 2 - 200, 640, t * out);
        put(down, 70 - 200, Y0 + (SIZES.length * CH) / 2 - 20, t * out, 1, -90);
        tops.forEach((el, j) => put(el, X0 + j * CW - 6, Y0 - CH + 4, p(lt, TABLE + 0.1 + j * 0.05, 0.3) * out));
        sides.forEach((el, i) => put(el, X0 - CW + 16, Y0 + i * CH - 6, p(lt, TABLE + 0.1 + i * 0.05, 0.3) * out));
        cells.forEach((C) => {
          const u = p(lt, TABLE + 0.35 + (C.i + C.j) * 0.09, 0.35, E.outBack);
          const red = C.over && lt > OVER + (C.i + C.j) * 0.05;
          put(C.el, X0 + C.j * CW, Y0 + C.i * CH, clamp(u * 2) * out, lerp(0.6, 1, u));
          C.el.style.color = red ? RED : 'inherit';
          C.el.style.borderColor = red ? RED : 'var(--glass-border)';
          C.el.style.background = red ? `color-mix(in srgb, ${RED} 14%, transparent)` : '';
        });
        const quiet = 1 - p(lt, OVER - 0.2, 0.3);
        put(formula, 0, 1370, p(lt, TABLE + 1.3, 0.4) * quiet);
        put(why, 0, 1440, p(lt, TABLE + 1.7, 0.4) * quiet);
        const o = p(lt, OVER + 0.3, 0.4, E.out);
        put(over, 0, 1370 + lerp(30, 0, o), o * out);
        put(small, 0, 1460, p(lt, OVER + 1.4, 0.4) * out);
      },
      // A thud for the limit, a run of pops as the table fills, low knocks for the cells over it.
      sounds(cue) {
        cue(CAP, 'thud', 70, 0.3);
        cue(CAP + 0.02, 'note', penta(5), 0.36, { tau: 0.8 });
        for (let d = 0; d < 2 * SIZES.length - 1; d++) cue(TABLE + 0.4 + d * 0.09, 'pop', penta(3 + d), 0.2);
        cells.filter((C) => C.over).forEach((C, k) => cue(OVER + (C.i + C.j) * 0.05 + k * 0.01, 'wood', 300, 0.14));
        cue(OVER + 0.3, 'note', penta(2), 0.3, { tau: 0.8 });
      },
    };
  });
})();
