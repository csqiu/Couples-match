// Scene "ripple-list": one answer at work. The picked pair locks above the other with a
// "Rule" mark, three dials (my rank, your rank, distance) settle, and then many other
// rows of the list move at once.
// Parameters: rows ([[row, column], ...], the list before the answer), picked, other (which
// of those rows, counted from 0), after (the order afterwards), dials (their names), says.
(() => {
  const { h, put, p, E, lerp, win, penta, kit } = PW;
  const X = 70;
  const W = 660;
  const K = 0.62;
  const H = 148 * K;
  const Y = (i) => 490 + i * 98;

  PW.scene('ripple-list', (world, params, { stage }) => {
    const length = 12.5;
    const RULE = 0.9;
    const DIALS = 4.2;
    const MOVE = 9.0;
    const cells = params.rows ?? [
      [0, 0],
      [1, 0],
      [0, 3],
      [1, 1],
      [2, 1],
      [0, 2],
      [3, 0],
      [2, 2],
    ];
    const picked = params.picked ?? 4;
    const other = params.other ?? 2;
    // Slot of each row: before the answer, once the rule holds, and once the weights settle.
    const before = cells.map((_, i) => i);
    const ruled = cells.map((_, i) => (i === picked ? other : i >= other && i < picked ? i + 1 : i));
    const after = params.after ?? [0, 2, 4, 1, 3, 7, 6, 5];
    const names = (cell) => [world.PROGRAMS[0][cell[0]][0], world.PROGRAMS[1][cell[1]][0]];
    const rows = cells.map((cell) => kit.row(stage, names(cell), { k: K, w: W, font: 30 }));
    const nums = cells.map((_, i) => {
      const el = h('div.abs.mono', {
        text: i + 1,
        style: `width:${118 * K}px;line-height:${H}px;text-align:center;font-size:${44 * K}px;font-weight:600;color:var(--plum-deep);z-index:4`,
      });
      stage.append(el);
      return el;
    });
    const bracket = h('div.abs', {
      style: `width:20px;height:${(98 + H - 30).toFixed(0)}px;border:5px solid var(--action);border-left:0;border-radius:0 16px 16px 0;box-sizing:border-box`,
    });
    const tag = h('div.abs.pill', {
      text: params.tag ?? 'Rule: stays above',
      style:
        'padding:12px 22px;font-size:28px;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
    });
    stage.append(bracket, tag);
    const TRACK = 560;
    const dials = (params.dials ?? ['My rank', 'Your rank', 'Distance']).map((text, i) => {
      const label = h('div.abs', { text, style: 'width:230px;font-size:36px;font-weight:600' });
      const track = h('div.abs', {
        style: `width:${TRACK}px;height:12px;border-radius:6px;background:color-mix(in srgb, var(--muted) 28%, transparent)`,
      });
      const knob = h('div.abs', {
        style: `width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:var(--${['partner-1', 'partner-2', 'action'][i % 3]});box-shadow:var(--shadow-soft)`,
      });
      stage.append(label, track, knob);
      return { label, track, knob, rest: [0.62, 0.48, 0.78][i % 3], swing: [0.3, -0.34, 0.26][i % 3] };
    });
    const says = kit.line(stage, params.says ?? 'One answer moves many rows.', 'font-size:54px;font-weight:700');
    const slotAt = (i, lt) => {
      const a = lerp(before[i], ruled[i], p(lt, RULE, 0.6, E.inOut));
      return lerp(a, after[i], p(lt, MOVE + after[i] * 0.05, 0.7, E.inOut));
    };

    return {
      length,
      moments: { rule: RULE, dials: DIALS, move: MOVE },
      frame: [440, 1760],
      title: { word: 'One answer', sub: 'It does two things.' },
      token(K, lt, st) {
        st.o *= 1 - win(lt, 0, length, 0.3);
      },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, 0, 0.4);
        const locked = p(lt, RULE + 0.5, 0.3);
        rows.forEach((R, i) => {
          const mine = i === picked || i === other;
          const moving = after[i] !== ruled[i] ? win(lt, MOVE, MOVE + 0.9, 0.2) : 0;
          R.el.style.borderColor = (mine && locked > 0.5) || moving > 0.4 ? 'var(--action)' : 'var(--glass-border)';
          R.el.style.zIndex = i === picked ? 3 : 1;
          put(R.el, X + (i === picked ? Math.sin(Math.PI * p(lt, RULE, 0.6)) * 26 : 0), Y(slotAt(i, lt)), inn * out);
        });
        nums.forEach((el, i) => put(el, X, Y(i), inn * out));
        const top = slotAt(picked, lt);
        const u = p(lt, RULE + 0.55, 0.4, E.outBack);
        // The bracket joins the two rows while they are neighbours; the tag stays with the rule.
        const apart = after[other] === after[picked] + 1 ? 0 : p(lt, MOVE, 0.3);
        put(bracket, X + W + 10, Y(top) + 15, (u > 0 ? 1 : 0) * Math.min(1, u * 2) * (1 - apart) * out);
        put(tag, X + W + 36, Y(top) + 98 / 2 + H / 2 - 28, (u > 0 ? 1 : 0) * Math.min(1, u * 2) * out, lerp(0.6, 1, u));
        dials.forEach((D, i) => {
          const y = 1340 + i * 78;
          const o = p(lt, DIALS + i * 0.7, 0.4) * out;
          // Each knob swings, then comes to rest.
          const s = Math.max(0, lt - DIALS - i * 0.7);
          const at = D.rest + D.swing * Math.exp(-s * 1.5) * Math.cos(s * 5);
          put(D.label, X + 20, y - 24, o);
          put(D.track, X + 20 + 250, y - 6, o);
          put(D.knob, X + 20 + 250 + TRACK * at, y, o);
        });
        put(says, 0, 1610 + lerp(24, 0, p(lt, MOVE, 0.4, E.out)), p(lt, MOVE, 0.4) * out);
      },
      // A lock for the rule, a note for each dial, and a riffle as the rows move.
      sounds(cue) {
        cue(RULE, 'whoosh', 700, 0.16, { f2: 1300, dur: 0.5 });
        cue(RULE + 0.6, 'wood', 360, 0.34);
        cue(RULE + 0.62, 'tick', 1500, 0.2);
        dials.forEach((D, i) => cue(DIALS + i * 0.7, 'note', penta(5 + i * 2), 0.32, { tau: 0.6 }));
        cue(MOVE - 0.05, 'whoosh', 1500, 0.18, { f2: 500, dur: 0.6 });
        for (let k = 0; k < 10; k++)
          cue(MOVE + 0.1 + k * 0.05, 'wood', 500 + ((k * 91) % 500), 0.1 + (k % 3) * 0.02, {
            pan: ((k * 7) % 11) / 5.5 - 1,
          });
        cue(MOVE + 0.8, 'note', penta(9), 0.36, { tau: 0.7 });
      },
    };
  });
})();
