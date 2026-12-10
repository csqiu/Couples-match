// Scene "lines": a rank list where every line is a pair, one pill from each partner.
// Then the match reads down the list and stops at the first line that works out.
// Parameters: pairs ([[yourRank, theirRank], ...], counted from 0), match (which line
// works out, counted from 0; false when none does: then both circles drop off the bottom),
// found (the line under the list), alone (with match false: a second line under it).
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;
  const Y = (i) => 540 + i * 176;

  PW.scene('lines', (world, params, { stage }) => {
    const PAIRS = params.pairs ?? [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
      [2, 1],
    ];
    const MISS = params.match === false;
    const HIT = MISS ? PAIRS.length : Math.min(params.match ?? 2, PAIRS.length - 1);
    const SCAN = 3.6;
    const STEP = 0.6;
    const MATCH = SCAN + 0.3 + HIT * STEP;
    const ALONE = MATCH + 1.8;
    const length = MISS ? ALONE + 2.6 : 7.2;
    const T = (i) => 0.4 + i * 0.28;
    const rows = PAIRS.map(([r, c], i) => {
      const badge = h('span', {
        style:
          'position:absolute;right:22px;top:40px;width:64px;height:64px;border-radius:50%;font-size:38px;font-weight:600;display:flex;align-items:center;justify-content:center',
      });
      const card = h(
        'div.abs.glass',
        { style: 'left:70px;width:940px;height:148px;border-radius:40px;border:4px solid var(--glass-border)' },
        [
          h('span.mono', {
            text: i + 1,
            style:
              'position:absolute;left:0;top:0;width:118px;line-height:140px;text-align:center;font-size:44px;font-weight:600;color:var(--plum-deep)',
          }),
          badge,
        ],
      );
      stage.append(card);
      const pills = [r, c].map((rank, side) =>
        kit.chip(stage, side, world.PROGRAMS[side][rank][0], 'width:330px;height:84px;font-size:36px'),
      );
      return { card, badge, pills };
    });
    const pointer = h('div.abs', {
      style:
        'width:0;height:0;border-top:20px solid transparent;border-bottom:20px solid transparent;border-left:30px solid var(--action)',
    });
    stage.append(pointer);
    const found = kit.line(
      stage,
      params.found ?? (MISS ? 'Both unmatched' : 'The highest pair that works out.'),
      MISS ? 'font-size:60px;font-weight:700' : '',
    );
    // With no line that works, the couple drops off the bottom of the list.
    const lost = MISS ? kit.pair(stage, 110) : null;
    const alone = MISS
      ? kit.line(stage, params.alone ?? 'Even if one of you could have matched.', 'font-size:44px')
      : null;

    return {
      length,
      moments: MISS
        ? { pairs: T(0), scan: SCAN, match: MATCH, alone: ALONE }
        : { pairs: T(0), scan: SCAN, match: MATCH },
      frame: [500, 1560],
      title: { word: 'Rank pairs', sub: 'One program for you, one for your partner.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        rows.forEach((R, i) => {
          const inn = p(lt, T(i) - 0.15, 0.4, E.out);
          // Lines above the match did not work out; lines below it are never reached.
          const read = i <= HIT ? p(lt, SCAN + 0.3 + i * STEP, 0.25) : p(lt, MATCH + 0.1, 0.4);
          const dim = i === HIT ? 1 : lerp(1, i < HIT ? 0.38 : 0.55, read);
          put(R.card, 0, Y(i) + (1 - inn) * 30, inn * dim * out);
          const hit = i === HIT && read > 0.5;
          R.card.style.borderColor = hit ? 'var(--action)' : 'var(--glass-border)';
          R.badge.textContent = i < HIT ? '✕' : i === HIT ? '✓' : '';
          R.badge.style.background = i === HIT ? 'var(--action)' : 'transparent';
          R.badge.style.color = i === HIT ? 'var(--action-fg)' : 'var(--muted)';
          R.badge.style.transform = `scale(${(i <= HIT ? p(lt, SCAN + 0.3 + i * STEP, 0.3, E.outBack) : 0).toFixed(3)})`;
          R.pills.forEach((el, side) => {
            const u = p(lt, T(i), 0.55, E.out);
            const x = lerp(side ? 1120 : -370, side ? 556 : 196, u);
            put(el, x, Y(i) + 32, clamp(u * 3) * dim * out, 1 + (hit ? 0.03 : 0));
          });
        });
        const at = clamp((lt - SCAN) / STEP - 0.5, 0, HIT);
        const row = Math.floor(at) + p(at % 1, 0.5, 0.5);
        put(pointer, 26, Y(Math.min(row, HIT)) + 54, p(lt, SCAN, 0.25) * (1 - p(lt, MATCH + 1.2, 0.4)) * out);
        const u = p(lt, MATCH + 0.25, 0.4, E.out);
        put(found, 0, (MISS ? 1486 : 1456) + lerp(24, 0, u), u * out);
        if (MISS) {
          const fall = p(lt, MATCH - 0.1, 0.7, E.in);
          lost.at(
            540,
            Y(HIT) + 40 + fall * 110,
            lerp(0.5, 1.5, fall),
            p(lt, MATCH - 0.3, 0.25) * lerp(1, 0.3, fall) * out,
          );
          put(alone, 0, 1580, p(lt, ALONE, 0.4) * out);
        }
      },
      // Two pills click together on every line; the match ticks down and chimes on its line.
      sounds(cue) {
        rows.forEach((R, i) => {
          cue(T(i), 'whoosh', 900, 0.08, { f2: 500, dur: 0.4 });
          cue(T(i) + 0.45, 'wood', 380 + i * 30, 0.26);
          cue(T(i) + 0.47, 'pop', penta(3 + i), 0.14);
        });
        for (let i = 0; i < HIT; i++) cue(SCAN + 0.3 + i * STEP, 'tick', 700 - i * 80, 0.26);
        if (MISS) {
          cue(MATCH - 0.1, 'whoosh', 900, 0.2, { f2: 300, dur: 0.7 });
          cue(MATCH + 0.6, 'thud', 60, 0.34);
          return;
        }
        cue(MATCH, 'note', penta(7), 0.46, { tau: 0.7 });
        cue(MATCH + 0.08, 'note', penta(10), 0.4, { tau: 0.8 });
      },
    };
  });
})();
