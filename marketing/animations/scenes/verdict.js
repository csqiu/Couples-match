// Scene "verdict": the catches as numbered rows. Some get a tag and step back, one is
// picked out, and two lines under the rows say what to make of it.
// Parameters: rows (their names), tag, tagged (which rows get the tag, counted from 0),
// pick (the row picked out), says, small.
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;

  PW.scene('verdict', (world, params, { stage }) => {
    const THEORY = 0.6;
    const ONE = 2.6;
    const GOOD = 6.4;
    const length = 8.9;
    const TAGGED = params.tagged ?? [1, 2];
    const PICK = params.pick ?? 0;
    const rows = (params.rows ?? ['The 300-row limit', 'Same program', 'Knock-on effects']).map((text, i) => {
      const tag = h('span.pill', {
        text: params.tag ?? 'Mostly theoretical',
        style:
          'margin-left:auto;padding:10px 20px;font-size:26px;white-space:nowrap;background:color-mix(in srgb, var(--muted) 16%, transparent);color:var(--muted);opacity:0',
      });
      const el = h(
        'div.abs.glass',
        {
          style:
            'width:900px;height:132px;border-radius:40px;border:4px solid var(--glass-border);box-sizing:border-box;display:flex;align-items:center;gap:26px;padding:0 28px;font-size:42px;font-weight:600',
        },
        [
          h('span.mono', {
            text: i + 1,
            style:
              'flex:none;width:76px;height:76px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:42px;display:flex;align-items:center;justify-content:center',
          }),
          h('span', { text }),
          tag,
        ],
      );
      stage.append(el);
      return { el, tag };
    });
    const says = kit.line(stage, params.says ?? 'Over 300 combinations?', 'font-size:72px;font-weight:700');
    const small = kit.line(
      stage,
      params.small ?? 'Then you are in pretty good shape.',
      'font-size:50px;font-weight:600',
    );

    return {
      length,
      moments: { theory: THEORY, one: ONE, good: GOOD },
      frame: [440, 1500],
      title: { word: 'In practice', sub: 'How much each one matters.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const one = p(lt, ONE, 0.4);
        rows.forEach((R, i) => {
          const inn = p(lt, 0.1 + i * 0.1, 0.4, E.out);
          const tagged = TAGGED.includes(i);
          put(R.el, 90, 600 + i * 168 + (1 - inn) * 30, inn * (tagged ? lerp(1, 0.45, one) : 1) * out);
          const t = tagged ? p(lt, THEORY + TAGGED.indexOf(i) * 0.35, 0.35, E.outBack) : 0;
          R.tag.style.opacity = clamp(t * 2).toFixed(3);
          R.tag.style.transform = `scale(${lerp(0.6, 1, t).toFixed(3)})`;
          R.el.style.borderColor = i === PICK && lt > ONE ? 'var(--action)' : 'var(--glass-border)';
        });
        const s = p(lt, ONE + 0.8, 0.45, E.out);
        put(says, 0, 1180 + lerp(30, 0, s), s * out);
        put(small, 0, 1290, p(lt, GOOD, 0.4) * out);
      },
      sounds(cue) {
        rows.forEach((R, i) => cue(0.1 + i * 0.1, 'pop', penta(4 + i), 0.2));
        TAGGED.forEach((i, k) => cue(THEORY + k * 0.35, 'tick', 1000, 0.2));
        cue(ONE, 'note', penta(6), 0.3, { tau: 0.6 });
        cue(GOOD, 'note', penta(9), 0.34, { tau: 0.8 });
      },
    };
  });
})();
