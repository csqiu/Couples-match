// Scene "caught": the match reads down the list with its safety net (PW.netList) and stops
// at one row. In the net, one circle lands on the program and the other waits on No Match.
// Above the net, the net is never reached.
// Parameters: pairs (the main list, as in "net"), stop (the row it stops at, counted from 0),
// says, after (the two lines under the list), sub.
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;

  PW.scene('caught', (world, params, { stage }) => {
    const L = PW.netList(stage, world, params.pairs);
    const STOP = Math.min(params.stop ?? L.first + 3, L.rows.length - 1);
    const inNet = STOP >= L.first;
    const SCAN = 0.7;
    const STEP = Math.min(0.32, 2.6 / Math.max(STOP, 1));
    const HIT = SCAN + STOP * STEP + 0.2;
    const AFTER = HIT + 3.4;
    const length = params.after === null || !inNet ? HIT + 3.2 : AFTER + 3.2;
    const R = L.rows[STOP];
    const pointer = h('div.abs', {
      style:
        'width:0;height:0;border-top:16px solid transparent;border-bottom:16px solid transparent;border-left:24px solid var(--action)',
    });
    stage.append(pointer);
    const netTop = L.Y(L.first) - 12;
    const frame = h('div.abs', {
      style: `width:${L.W + 28}px;height:${L.Y(L.rows.length - 1) + L.H + 12 - netTop}px;border:5px dashed var(--action);border-radius:34px;box-sizing:border-box`,
    });
    stage.append(frame);
    // The two partners: in the net, the one with a program is solid and the other waits.
    const dots = [0, 1].map((side) => kit.dot(stage, side + 1, 62));
    const says = kit.line(
      stage,
      params.says ?? (inNet ? 'One of you has a position.' : 'The net is never reached.'),
      'font-size:50px;font-weight:700',
    );
    const after =
      inNet && params.after !== null
        ? kit.line(
            stage,
            params.after ?? 'Better than both starting over.',
            'font-size:50px;font-weight:700;color:var(--accent)',
          )
        : null;

    return {
      length,
      moments: after ? { scan: SCAN, stop: HIT, after: AFTER } : { scan: SCAN, stop: HIT },
      frame: [430, 1720],
      title: {
        word: inNet ? 'Caught' : 'Above the net',
        sub: params.sub ?? (inNet ? 'The same bad day, with the net.' : 'When a row above works.'),
      },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, 0, 0.4);
        const hit = p(lt, HIT, 0.3);
        L.rows.forEach((row, i) => {
          const read = i < STOP ? p(lt, SCAN + i * STEP, 0.2) : i > STOP ? hit : 0;
          const mine = i === STOP && hit > 0.5;
          row.el.style.borderColor = mine ? 'var(--action)' : 'var(--glass-border)';
          row.badge.textContent = i < STOP ? '✕' : '✓';
          row.badge.style.background = i === STOP ? 'var(--action)' : 'transparent';
          row.badge.style.color = i === STOP ? 'var(--action-fg)' : 'var(--muted)';
          row.badge.style.transform = `scale(${(i < STOP ? p(lt, SCAN + i * STEP, 0.25, E.outBack) : i === STOP ? p(lt, HIT, 0.3, E.outBack) : 0).toFixed(3)})`;
          put(row.el, L.X, L.Y(i), inn * lerp(1, i < STOP ? 0.42 : 0.5, read) * out, 1 + (mine ? 0.03 : 0));
        });
        put(frame, L.X - 14, netTop, inn * lerp(1, inNet ? 1 : 0.4, hit) * out);
        const at = clamp((lt - SCAN) / STEP, 0, STOP);
        const row = Math.floor(at) + p(at % 1, 0.4, 0.6);
        const py = lerp(
          L.Y(Math.floor(Math.min(row, STOP))),
          L.Y(Math.ceil(Math.min(row, STOP))),
          Math.min(row, STOP) % 1,
        );
        put(pointer, L.X - 44, py + L.H / 2 - 16, p(lt, SCAN - 0.3, 0.25) * out);
        // The circles land on the row's two pills.
        dots.forEach((el, side) => {
          const u = p(lt, HIT + 0.15 + side * 0.12, 0.5, E.out);
          const waits = inNet && R.side !== side;
          const x = L.X + R.slots[side].x + 4;
          put(el, x, L.Y(STOP) + L.H / 2 + lerp(-60, 0, u), clamp(u * 2) * (waits ? 0.3 : 1) * out, lerp(1.6, 1, u));
        });
        put(
          says,
          0,
          1590 + lerp(24, 0, p(lt, HIT + 0.4, 0.4, E.out)),
          p(lt, HIT + 0.4, 0.4) * (after ? 1 - p(lt, AFTER - 0.2, 0.3) : 1) * out,
        );
        if (after) put(after, 0, 1590 + lerp(24, 0, p(lt, AFTER, 0.4, E.out)), p(lt, AFTER, 0.4) * out);
      },
      // Ticks down the list, lower in the net, and a note where it stops.
      sounds(cue) {
        for (let i = 0; i < STOP; i++) cue(SCAN + i * STEP, 'tick', i < L.first ? 760 - i * 40 : 520, 0.22);
        cue(HIT, 'note', penta(inNet ? 4 : 7), 0.44, { tau: 0.8 });
        if (!inNet) cue(HIT + 0.08, 'note', penta(10), 0.38, { tau: 0.8 });
        cue(HIT + 0.25, 'wood', 360, 0.24);
        if (after) cue(AFTER, 'note', penta(8), 0.4, { tau: 0.9 });
      },
    };
  });
})();
