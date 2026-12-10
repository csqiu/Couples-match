// Scene "auto": Pairwise adds the No Match rows for you. The main list stands, the No Match
// block drops in under it with an "Added for you" tag, a switch keeps it at the end, and a
// short checklist ticks off.
// Parameters: pairs (the main list, as in "net"), tag, switch (its label), checks (lines).
(() => {
  const { h, put, p, E, lerp, penta } = PW;

  PW.scene('auto', (world, params, { stage }) => {
    const length = 11;
    const ADD = 0.8;
    const SWITCH = 3.2;
    const CHECKS = 5.4;
    const L = PW.netList(stage, world, params.pairs);
    const tag = h('div.abs.pill', {
      text: params.tag ?? 'Added for you',
      style:
        'padding:10px 20px;font-size:26px;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
    });
    const knob = h('i', {
      style: 'position:absolute;top:6px;left:6px;width:48px;height:48px;border-radius:50%;background:var(--action-fg)',
    });
    const track = h('span', { style: 'position:relative;flex:none;width:100px;height:60px;border-radius:30px' }, knob);
    const toggle = h(
      'div.abs.glass',
      {
        style:
          'width:780px;height:104px;border-radius:36px;border:4px solid var(--glass-border);box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;padding:0 26px 0 34px;font-size:36px;font-weight:600',
      },
      [h('span', { text: params.switch ?? 'Keep No Match rows at the end' }), track],
    );
    stage.append(tag, toggle);
    const checks = (
      params.checks ?? ['No Match pairs are at the bottom', 'Every row can be your match', 'No unresolved conflicts']
    ).map((text) => {
      const el = h(
        'div.abs',
        { style: 'width:780px;display:flex;align-items:center;gap:22px;font-size:38px;font-weight:500' },
        [
          h('span', {
            text: '✓',
            style:
              'flex:none;width:52px;height:52px;border-radius:50%;background:var(--accent);color:var(--accent-fg);font-size:32px;display:flex;align-items:center;justify-content:center',
          }),
          h('span', { text }),
        ],
      );
      stage.append(el);
      return el;
    });
    const SHIFT = 296;

    return {
      length,
      moments: { add: ADD, switch: SWITCH, checks: CHECKS },
      frame: [430, 1700],
      title: { word: 'In Pairwise', sub: 'These rows are added for you.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, 0, 0.4);
        // The list makes room for the checklist: it moves up and its main rows step back.
        const up = p(lt, CHECKS - 0.6, 0.7, E.inOut);
        L.rows.forEach((R, i) => {
          const net = R.kind === 'net';
          const u = net ? p(lt, ADD + (i - L.first) * 0.12, 0.45, E.out) : inn;
          const gone = net ? 1 : 1 - up;
          put(R.el, L.X, L.Y(i) - up * (SHIFT + (net ? 170 : 0)) + (net ? (1 - u) * 50 : 0), u * gone * out);
          R.el.style.borderColor = net && lt > ADD ? 'var(--action)' : 'var(--glass-border)';
        });
        const t = p(lt, ADD + 0.6, 0.4, E.outBack);
        put(
          tag,
          L.X + L.W + 20,
          L.Y(L.first) + 10 - up * (SHIFT + 170),
          (t > 0 ? 1 : 0) * Math.min(1, t * 2) * out,
          lerp(0.6, 1, t),
        );
        const s = p(lt, SWITCH, 0.45, E.out);
        put(toggle, 110, lerp(1590, 1110, up) + lerp(30, 0, s), s * out);
        const on = p(lt, SWITCH + 0.6, 0.3, E.inOut);
        track.style.background = on > 0.5 ? 'var(--accent)' : 'color-mix(in srgb, var(--muted) 40%, transparent)';
        knob.style.transform = `translateX(${(on * 40).toFixed(1)}px)`;
        checks.forEach((el, i) => {
          const u = p(lt, CHECKS + i * 0.5, 0.4, E.out);
          put(el, 130 + (1 - u) * 30, 1270 + i * 84, u * out);
        });
      },
      // The block drops in, the switch clicks on, and a tick for each line of the checklist.
      sounds(cue) {
        cue(ADD, 'whoosh', 1300, 0.18, { f2: 500, dur: 0.6 });
        for (let i = 0; i < 6; i++) cue(ADD + 0.3 + i * 0.12, 'wood', 340 + i * 30, 0.2);
        cue(SWITCH + 0.6, 'tick', 1400, 0.3);
        cue(SWITCH + 0.65, 'pop', penta(8), 0.2);
        checks.forEach((el, i) => cue(CHECKS + i * 0.5, 'note', penta(6 + i), 0.34, { tau: 0.5 }));
      },
    };
  });
})();
