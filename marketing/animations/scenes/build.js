// Scene "build": a messy pile of rank-list lines. Three steps light up in turn while the
// lines straighten into a numbered list.
// Parameters: rows (how many lines, up to 8), worry (the line over the pile), steps (three labels).
(() => {
  const { h, put, p, E, lerp, clamp, win, rng, penta, kit } = PW;
  const Y = (i) => 540 + i * 128;

  PW.scene('build', (world, params, { stage }) => {
    const length = 8.6;
    const ROWS = Math.min(params.rows ?? 8, 8, world.N * world.N);
    const STEPS = params.steps ?? ['Rank', 'This or that', 'Your list'];
    const HELP = 2.6;
    const LIT = [3.6, 4.6, 6.0];
    const rand = rng(21);
    // Where each line lies in the pile; the pile is in no particular order.
    const order = Array.from({ length: ROWS }, (_, i) => i).sort(() => rand() - 0.5);
    const rows = Array.from({ length: ROWS }, (_, i) => {
      const K = world.finalAt(i);
      const num = h('span.mono', {
        text: i + 1,
        style: 'width:96px;text-align:center;font-size:38px;font-weight:600;color:var(--plum-deep)',
      });
      const el = h(
        'div.abs.glass',
        {
          style:
            'width:800px;height:104px;margin:-52px 0 0 -400px;border-radius:34px;display:flex;align-items:center;font-size:38px;font-weight:600',
        },
        [
          num,
          h('span.mark', { style: '--s:46px;margin-right:26px' }, [h('i'), h('i')]),
          h('span', {
            html: `<span class="c1">${world.PROGRAMS[0][K.r][0]}</span> · <span class="c2">${world.PROGRAMS[1][K.c][0]}</span>`,
          }),
        ],
      );
      stage.append(el);
      const slot = order.indexOf(i);
      return {
        el,
        num,
        slot,
        mx: 540 + (rand() - 0.5) * 200,
        my: 700 + slot * (640 / ROWS) + (rand() - 0.5) * 50,
        mr: (rand() - 0.5) * 44,
      };
    });
    const worry = kit.line(stage, params.worry ?? 'Which line goes first?', 'color:var(--warn)');
    const chips = STEPS.map((text, i) => {
      const el = h('div.abs.pill.display', {
        text: `${i + 1}  ${text}`,
        style: `left:${70 + i * 320}px;width:300px;height:92px;justify-content:center;font-size:36px;font-weight:600;white-space:pre;border:3px solid var(--action)`,
      });
      stage.append(el);
      return el;
    });

    return {
      length,
      moments: { help: HELP, rank: LIT[0], questions: LIT[1], list: LIT[2] },
      frame: [470, 1760],
      title: { word: 'Get it right', sub: 'Pairwise puts every pair in your true order.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        rows.forEach((R, i) => {
          const inn = p(lt, 0.2 + R.slot * 0.08, 0.45, E.outBack);
          // The top of the list settles first.
          const tidy = p(lt, LIT[0] + 0.1 + i * 0.3, 0.75);
          const sway = (1 - tidy) * Math.sin(lt * 2.2 + i * 1.7);
          put(
            R.el,
            lerp(R.mx + sway * 7, 540, tidy),
            lerp(R.my + (1 - inn) * -60, Y(i) + 52, tidy),
            clamp(inn * 2) * out,
            lerp(0.8, 1, inn),
            (R.mr + sway * 1.5) * (1 - tidy),
          );
          R.el.style.zIndex = tidy > 0 && tidy < 1 ? 3 : 1;
          R.num.style.opacity = p(lt, LIT[0] + 0.1 + i * 0.3 + 0.55, 0.25).toFixed(3);
        });
        put(worry, 0, 1480, win(lt, 1.0, HELP + 0.2, 0.3) * out);
        chips.forEach((el, i) => {
          const inn = p(lt, HELP + i * 0.1, 0.4, E.out);
          const lit = p(lt, LIT[i], 0.25);
          el.style.background = lit > 0.5 ? 'var(--action)' : 'transparent';
          el.style.color = lit > 0.5 ? 'var(--action-fg)' : 'var(--text)';
          put(
            el,
            0,
            1620 + lerp(24, 0, inn),
            inn * lerp(0.45, 1, lit) * out,
            1 + 0.06 * Math.sin(clamp((lt - LIT[i]) / 0.35) * Math.PI),
          );
        });
      },
      // Lines clatter into a pile, then click into place one by one as the steps chime.
      sounds(cue) {
        rows.forEach((R) =>
          cue(0.2 + R.slot * 0.08 + 0.3, 'wood', 300 + ((R.slot * 97) % 300), 0.2, { pan: (R.mx - 540) / 200 }),
        );
        cue(HELP, 'whoosh', 500, 0.2, { f2: 1500, dur: 0.6 });
        LIT.forEach((t, i) => cue(t, 'note', penta(5 + i * 2), 0.42, { tau: 0.6 }));
        rows.forEach((R, i) => cue(LIT[0] + 0.1 + i * 0.3 + 0.7, 'tick', 900 + i * 60, 0.2));
        cue(LIT[2] + 0.1, 'note', penta(12), 0.36, { tau: 0.9 });
      },
    };
  });
})();
