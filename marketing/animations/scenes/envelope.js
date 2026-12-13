// Scene "envelope": pretend it is Match Day. An envelope opens and a letter slides up.
// Parameters: front (the words on the envelope), letter (the words on the letter).
(() => {
  const { h, put, p, E, lerp, penta } = PW;
  const W = 680;
  const H = 440;

  PW.scene('envelope', (world, params, { stage }) => {
    const OPEN = 1.9;
    const length = 3.8;
    const letter = h('div.abs.glass.display', {
      text: params.letter ?? 'Make up a result.',
      style: `width:${W - 90}px;height:${H - 60}px;border-radius:28px;border:4px solid var(--glass-border);box-sizing:border-box;display:flex;align-items:flex-start;justify-content:center;padding-top:54px;font-size:54px;font-weight:700`,
    });
    const body = h(
      'div.abs',
      {
        style: `width:${W}px;height:${H}px;border-radius:36px;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft);display:flex;align-items:flex-end;justify-content:center;box-sizing:border-box;padding-bottom:70px;overflow:hidden`,
      },
      [
        h('div', {
          style: `position:absolute;left:0;top:0;width:${W}px;height:${H * 0.55}px;background:rgba(255,255,255,0.14);clip-path:polygon(0 0,100% 0,50% 100%)`,
        }),
        h('div.display', { text: params.front ?? 'Match Day', style: 'font-size:70px;font-weight:700' }),
      ],
    );
    stage.append(letter, body);

    return {
      length,
      moments: { open: OPEN },
      frame: [440, 1500],
      title: { word: 'The simplest test', sub: 'Pretend it is Match Day.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const inn = p(lt, 0.1, 0.5, E.outBack);
        const up = p(lt, OPEN, 0.7, E.out);
        put(letter, 540 - (W - 90) / 2, lerp(900, 620, up), p(lt, OPEN - 0.1, 0.2) * out);
        put(body, 540 - W / 2, 860 + lerp(40, 0, inn) + up * 60, p(lt, 0.1, 0.3) * out);
      },
      sounds(cue) {
        cue(0.1, 'pop', penta(4), 0.26);
        cue(OPEN, 'whoosh', 500, 0.22, { f2: 1500, dur: 0.6 });
        cue(OPEN + 0.5, 'note', penta(8), 0.3, { tau: 0.6 });
      },
    };
  });
})();
