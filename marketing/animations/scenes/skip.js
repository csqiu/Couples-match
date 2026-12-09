// Scene "skip": a this-or-that question about the two lines comes up and is stamped
// "Skipped". Then the two lines sit on the list with a tag between them.
// Parameters: ask (the words over the question), stamp, tag (the mark on the two
// lines), after (the closing line).
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const CARD = { x: 110, y: 620, w: 860, h: 500 };
  const Y = [760, 1010];

  PW.scene('skip', (world, params, { stage }) => {
    const length = 7.4;
    const ASK = 0.3;
    const SKIP = 2.4;
    const MARK = 3.6;
    const CALM = 5.5;
    const names = kit.trio(world);
    const card = h(
      'div.abs.glass',
      {
        style: `width:${CARD.w}px;height:${CARD.h}px;border-radius:48px;border:4px solid var(--glass-border);box-sizing:border-box`,
      },
      [
        h('div.display', {
          text: params.ask ?? 'This or that?',
          style: 'position:absolute;left:0;right:0;top:36px;text-align:center;font-size:52px;font-weight:700',
        }),
        h('div.muted', {
          text: 'or',
          style: 'position:absolute;left:0;right:0;top:262px;text-align:center;font-size:38px;font-weight:600',
        }),
      ],
    );
    stage.append(card);
    // The two options sit inside the card, so they move with it.
    [names.a, names.b].forEach((pair, i) => {
      const R = kit.row(stage, pair, { k: 0.8, w: 720 });
      R.el.style.left = `${(CARD.w - 720) / 2 - 4}px`;
      R.el.style.top = `${130 + i * 190}px`;
      card.append(R.el);
    });
    const stamp = h(
      'div.abs.display',
      { style: 'left:0;width:1080px;display:flex;justify-content:center;font-size:104px;font-weight:700' },
      h('span', {
        text: params.stamp ?? 'Skipped',
        style:
          'padding:10px 56px;border:10px solid var(--action);border-radius:36px;color:var(--action);background:var(--glass-strong)',
      }),
    );
    stage.append(stamp);
    const rows = [names.a, names.b].map((pair) => kit.row(stage, pair));
    const tag = h(
      'div.abs',
      { style: 'left:0;width:1080px;display:flex;justify-content:center' },
      h('span.pill', {
        text: params.tag ?? 'Same match either way',
        style:
          'padding:16px 44px;font-size:40px;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-soft)',
      }),
    );
    stage.append(tag);
    const after = kit.line(stage, params.after ?? 'One less thing to worry about.', 'font-size:54px;font-weight:700');

    return {
      length,
      moments: { ask: ASK, skip: SKIP, mark: MARK, calm: CALM },
      frame: [470, 1440],
      title: { word: 'Pairwise knows', sub: 'It only asks what can change your match.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, ASK, 0.5, E.out);
        const gone = p(lt, MARK - 0.15, 0.45, E.inOut);
        const skipped = p(lt, SKIP, 0.3);
        put(card, CARD.x - gone * 260, CARD.y + (1 - inn) * 40, inn * (1 - gone) * lerp(1, 0.55, skipped) * out);
        const st = p(lt, SKIP, 0.35, E.outBack);
        put(stamp, -gone * 260, 790, (st > 0 ? 1 : 0) * (1 - gone) * out, lerp(1.7, 1, st), -9);
        rows.forEach((R, i) => {
          const u = p(lt, MARK + 0.15 + i * 0.12, 0.5, E.out);
          put(R.el, 70 + (1 - u) * 80, Y[i], u * out);
        });
        const t = p(lt, MARK + 0.7, 0.4, E.outBack);
        put(tag, 0, 913, (t > 0 ? 1 : 0) * Math.min(1, t * 2) * out, lerp(0.6, 1, t));
        const u = p(lt, CALM, 0.45, E.out);
        put(after, 0, 1290 + lerp(24, 0, u), u * out);
      },
      // The question rises, the stamp thuds, the lines slide in and the tag chimes.
      sounds(cue) {
        cue(ASK, 'whoosh', 600, 0.14, { f2: 1300, dur: 0.5 });
        cue(ASK + 0.45, 'pop', penta(5), 0.2);
        cue(SKIP + 0.12, 'thud', 80, 0.34);
        cue(SKIP + 0.12, 'wood', 300, 0.3);
        cue(MARK - 0.1, 'whoosh', 1200, 0.14, { f2: 500, dur: 0.5 });
        cue(MARK + 0.6, 'wood', 420, 0.24);
        cue(MARK + 0.8, 'note', penta(7), 0.4, { tau: 0.7 });
        cue(CALM, 'note', penta(10), 0.34, { tau: 0.9 });
      },
    };
  });
})();
