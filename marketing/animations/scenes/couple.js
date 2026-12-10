// Scene "couple": the two partners side by side, each with a specialty and a short rank
// list. Then the pair at the top of their shared list forms under them.
// Parameters: names, specialties (one for each partner), label (the words over the top
// pair), top ([yourRank, theirRank] of the top pair, counted from 0). With brief, both
// partners come in quickly, there is no top pair, and note is a line under the cards.
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;
  const X = [60, 560];
  const W = 460;
  const TOP = 580;
  const ROW = { x: 70, y: 1330 };

  PW.scene('couple', (world, params, { stage }) => {
    const brief = !!params.brief;
    const length = brief ? 4.4 : 10.2;
    const WHEN = brief ? [0.4, 0.9] : [1.0, 3.8];
    // When each partner's programs come in: the first, then the gap between them.
    const STEP = brief ? [0.6, 0.25] : [1.2, 0.75];
    const LABEL = brief ? Infinity : 6.6;
    const BOTH = brief ? Infinity : 7.8;
    const NOTE = 2.6;
    const N = Math.min(world.N, 3);
    const names = params.names ?? ['Partner 1', 'Partner 2'];
    const specialties = params.specialties ?? ['', ''];
    const top = params.top ?? [1, 0];
    const sides = [0, 1].map((side) => {
      const card = h('div.abs.glass', {
        style: `width:${W}px;height:${300 + N * 110}px;border-radius:44px;border:4px solid var(--glass-border);box-sizing:border-box`,
      });
      const name = h('div.abs.display', {
        text: names[side],
        style: `width:${W}px;text-align:center;font-size:46px;font-weight:700`,
      });
      const specialty = h(`div.abs.c${side + 1}`, {
        text: specialties[side],
        style: `width:${W}px;text-align:center;font-size:34px;font-weight:600`,
      });
      stage.append(card, name, specialty);
      const dot = kit.dot(stage, side + 1, 96);
      const ranks = Array.from({ length: N }, (_, i) => {
        const num = h(`div.abs.mono.c${side + 1}`, {
          text: i + 1,
          style: 'width:70px;text-align:center;font-size:38px;font-weight:600',
        });
        stage.append(num);
        const pill = kit.chip(stage, side, world.PROGRAMS[side][i][0], 'width:330px;height:84px;font-size:36px');
        return { num, pill };
      });
      return { card, name, specialty, dot, ranks };
    });
    const label = kit.line(stage, params.label ?? 'Top of their list', 'font-size:40px;color:var(--muted)');
    const row = kit.row(
      stage,
      top.map((rank, side) => world.PROGRAMS[side][rank][0]),
      { num: 1 },
    );
    // Copies of the two pills fly down to the top line.
    const flyers = top.map((rank, side) =>
      kit.chip(
        stage,
        side,
        world.PROGRAMS[side][rank][0],
        'height:84px;font-size:36px;z-index:3;box-sizing:border-box',
      ),
    );
    const pillY = (i) => TOP + 300 + i * 110;
    const note = kit.line(stage, params.note ?? '', 'font-size:54px;font-weight:700');

    return {
      length,
      moments: brief
        ? { first: WHEN[0], second: WHEN[1], note: NOTE }
        : { first: WHEN[0], second: WHEN[1], top: LABEL, both: BOTH },
      frame: [540, 1520],
      title: { word: 'Meet a couple', sub: 'Each has a rank list of their own.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const split = p(lt, WHEN[0] - 0.35, 0.6);
        sides.forEach((S, side) => {
          const T = WHEN[side];
          const inn = p(lt, T - 0.15, 0.45, E.out);
          put(S.card, X[side], TOP + (1 - inn) * 30, inn * out);
          // The two circles start as the logo's mark and step apart, one to each card.
          const here = side ? 1 : p(lt, 0.1, 0.4);
          const dx = lerp(540 + (side ? 36 : -36), X[side] + W / 2, split);
          const dy = lerp(860, TOP + 92, split);
          put(
            S.dot,
            dx,
            dy,
            p(lt, 0.1, 0.4) * here * lerp(1, side ? lerp(0.45, 1, inn) : 1, split) * out,
            lerp(1.5, 1, split),
          );
          put(S.name, X[side], TOP + 160, p(lt, T, 0.35) * out);
          put(S.specialty, X[side], TOP + 222, p(lt, T + 0.25, 0.35) * out);
          S.ranks.forEach((R, i) => {
            const u = p(lt, T + STEP[0] + i * STEP[1], 0.4, E.outBack);
            const hit = i === top[side] ? Math.sin(clamp((lt - BOTH) / 0.5) * Math.PI) : 0;
            put(R.num, X[side] + 22, pillY(i) + 18, clamp(u * 2) * out);
            put(R.pill, X[side] + 100, pillY(i), clamp(u * 2) * out, lerp(0.7, 1, u) * (1 + hit * 0.08));
          });
        });
        const n = brief ? p(lt, NOTE, 0.45, E.out) : 0;
        put(note, 0, pillY(N) + 60 + lerp(24, 0, n), n * out);
        const u = p(lt, LABEL, 0.45, E.out);
        put(label, 0, ROW.y - 74, u * out);
        put(row.el, ROW.x, ROW.y + (1 - u) * 30, u * out);
        flyers.forEach((el, side) => {
          const f = p(lt, BOTH + side * 0.12, 0.7, E.inOut);
          const to = row.slots[side];
          el.style.width = `${lerp(330, to.w, f).toFixed(1)}px`;
          put(
            el,
            lerp(X[side] + 100, ROW.x + to.x, f),
            lerp(pillY(top[side]), ROW.y + to.y, f),
            (f > 0 && f < 1 ? 1 : 0) * out,
          );
          row.pills[side].style.opacity = f < 1 ? 0 : 1;
        });
        const done = lt > BOTH + 0.8;
        row.el.style.borderColor = done ? 'var(--action)' : 'var(--glass-border)';
        row.badge.style.transform = `scale(${p(lt, BOTH + 0.8, 0.35, E.outBack).toFixed(3)})`;
      },
      // A pop per card and per program, then the two pills land on the top line with a chime.
      sounds(cue) {
        WHEN.forEach((T, side) => {
          const pan = side ? 0.4 : -0.4;
          cue(T - 0.15, 'whoosh', 700, 0.12, { f2: 1200, dur: 0.4, pan });
          for (let i = 0; i < N; i++) cue(T + STEP[0] + i * STEP[1], 'pop', penta(4 + i + side), 0.22, { pan });
        });
        if (brief) return cue(NOTE, 'note', penta(7), 0.36, { tau: 0.7 });
        cue(LABEL, 'tick', 900, 0.2);
        cue(BOTH, 'whoosh', 1200, 0.14, { f2: 500, dur: 0.7 });
        cue(BOTH + 0.75, 'wood', 420, 0.3);
        cue(BOTH + 0.8, 'note', penta(7), 0.42, { tau: 0.7 });
        cue(BOTH + 0.88, 'note', penta(10), 0.36, { tau: 0.8 });
      },
    };
  });
})();
