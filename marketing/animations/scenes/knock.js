// Scene "knock": four programs in a ring, each with two spots filled. The couple takes
// both spots at one program; the two people there move on to the next, who move on in
// turn, and the last two come back around and nudge the couple.
// Parameters: says (the four captions, in order).
(() => {
  const { h, put, p, E, lerp, win, clamp, penta, kit } = PW;
  const C = { x: 540, y: 1010 };
  const R = 300;
  const GAP = 58;

  PW.scene('knock', (world, params, { stage }) => {
    const UNIT = 1.6;
    const PUSH = 3.4;
    const BUMP = 6.6;
    const BACK = 8.3;
    const DIFFER = 9.6;
    const length = 13.4;
    /** Centre of spot s (0 or 1) at place a on the ring; a counts programs clockwise from the top. */
    const spot = (a, s) => {
      const rad = ((-90 + 90 * a) * Math.PI) / 180;
      return { x: C.x + R * Math.cos(rad) + (s ? GAP : -GAP), y: C.y + R * Math.sin(rad) + 24 };
    };
    const boxes = [0, 1, 2, 3].map((j) => {
      const el = h(
        'div.abs.glass',
        {
          style:
            'width:270px;height:170px;margin:-85px 0 0 -135px;border-radius:36px;border:4px solid var(--glass-border);box-sizing:border-box;text-align:center;padding-top:10px;font-size:26px;font-weight:600',
        },
        h('span.muted', { text: world.PROGRAMS[j % 2][j][0] }),
      );
      stage.append(el);
      return el;
    });
    const grey = () =>
      h('i.abs', {
        style:
          'width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;background:color-mix(in srgb, var(--muted) 55%, transparent)',
      });
    const others = [];
    for (let j = 0; j < 4; j++)
      for (let s = 0; s < 2; s++) {
        const el = grey();
        stage.append(el);
        others.push({ el, j, s });
      }
    const pair = [kit.dot(stage, 1, 84), kit.dot(stage, 2, 84)];
    // When the people at program j move on: the couple lands first, then the push travels.
    const T = [PUSH + 0.35, BUMP, BUMP + 0.8, BACK];
    const says = (
      params.says ?? [
        'A couple takes two spots at once.',
        'Two people move, and bump two more.',
        'Now and then, it comes back around.',
        'So your result can differ a little.',
      ]
    ).map((text) =>
      kit.line(stage, text, 'left:90px;width:900px;font-size:58px;font-weight:700;line-height:1.15;text-wrap:balance'),
    );
    const WHEN = [PUSH, BUMP, BACK, DIFFER, length + 1];

    return {
      length,
      moments: { unit: UNIT, push: PUSH, bump: BUMP, back: BACK, differ: DIFFER },
      frame: [440, 1640],
      title: { n: 3, word: 'Knock-on effects', sub: 'A couple moves as a unit.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        boxes.forEach((el, j) => {
          const inn = p(lt, 0.1 + j * 0.08, 0.4, E.out);
          const at = spot(j, 0);
          put(el, at.x + GAP, at.y - 24, inn * out);
        });
        others.forEach((O) => {
          // People who are pushed on wait beside the next program until its spots empty. The
          // last two only come most of the way round: the couple is in their old spots.
          const a =
            O.j < 3
              ? O.j + 0.7 * p(lt, T[O.j], 0.7, E.inOut) + 0.3 * p(lt, T[O.j + 1], 0.5, E.inOut)
              : O.j + 0.62 * p(lt, T[O.j], 0.7, E.inOut);
          const at = spot(a, O.s);
          put(O.el, at.x, at.y, p(lt, 0.3 + O.j * 0.08, 0.3) * out);
        });
        const land = p(lt, PUSH, 0.5, E.inOut);
        const pulse = 1 + 0.12 * Math.sin(clamp((lt - UNIT) / 0.6) * Math.PI);
        const shake = Math.sin(clamp((lt - BACK - 0.5) / 0.8) * Math.PI * 4) * 12 * (lt > BACK + 0.5 ? 1 : 0);
        pair.forEach((el, s) => {
          const to = spot(0, s);
          const from = { x: C.x + (s ? 30 : -30), y: 520 };
          put(el, lerp(from.x, to.x, land) + shake, lerp(from.y, to.y, land), p(lt, 0.9, 0.4) * out, pulse);
        });
        says.forEach((el, i) => put(el, 0, 1490, win(lt, WHEN[i] + 0.15, WHEN[i + 1] - 0.05, 0.3) * out));
      },
      // The couple lands, then a knock for each pair of people that moves on.
      sounds(cue) {
        cue(UNIT, 'pop', penta(6), 0.22);
        cue(PUSH + 0.45, 'wood', 420, 0.3);
        T.forEach((t, j) => {
          cue(t, 'whoosh', 700, 0.14, { f2: 1200, dur: 0.5 });
          cue(t + 0.65, 'wood', 380 - j * 30, 0.24);
        });
        cue(BACK + 0.7, 'tick', 1300, 0.2);
        cue(DIFFER + 0.15, 'note', penta(4), 0.3, { tau: 0.8 });
      },
    };
  });
})();
