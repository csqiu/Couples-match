// Scene "follow": your partner's circle lands in one city and yours follows, then in
// another city and yours follows again. Last, yours goes to a dream program and stays.
// Parameters: places (two city names), dream (the label of the third place), rules
// (the three lines shown at the bottom).
(() => {
  const { h, svg, put, p, E, lerp, win, penta, kit } = PW;
  const SIZE = 150;
  const SPOTS = [
    { x: 760, y: 670 },
    { x: 320, y: 900 },
    { x: 700, y: 1230 },
  ];
  const HOME = [
    { x: 420, y: 1500 },
    { x: 660, y: 1500 },
  ];

  PW.scene('follow', (world, params, { stage }) => {
    const length = 8.2;
    const names = [...(params.places ?? ['Boston', 'Chicago']), params.dream ?? '★ Your dream program'];
    const rules = params.rules ?? [
      `Partner in ${names[0]}? You want ${names[0]}.`,
      `Partner in ${names[1]}? You want ${names[1]}.`,
      'A dream program? You can keep it.',
    ];
    const GO = [1.2, 3.2, 5.3];
    const spots = SPOTS.map((S, i) => {
      const ring = h('div.abs', {
        style:
          'width:270px;height:270px;margin:-135px 0 0 -135px;border-radius:50%;border:6px dashed var(--muted);box-sizing:border-box',
      });
      const label = h('div.abs', {
        text: names[i],
        style: `left:${S.x - 260}px;width:520px;text-align:center;font-size:38px;font-weight:600`,
      });
      stage.append(ring, label);
      return { ring, label };
    });
    const art = svg('svg', { width: 1080, height: 1920, style: 'position:absolute;left:0;top:0' });
    const link = svg('line', {
      stroke: 'var(--muted)',
      'stroke-width': 6,
      'stroke-dasharray': '4 16',
      'stroke-linecap': 'round',
    });
    art.append(link);
    stage.append(art);
    const you = kit.dot(stage, 1, SIZE);
    const partner = kit.dot(stage, 2, SIZE);
    const tags = ['You', 'Your partner'].map((text, i) => {
      const el = h('div.abs.muted', {
        text,
        style: `left:${HOME[i].x - 150}px;width:300px;text-align:center;font-size:34px;font-weight:600`,
      });
      stage.append(el);
      return el;
    });
    const lines = rules.map((text) => kit.line(stage, text, 'font-size:50px'));
    /** A hop from a to b: straight across, with a small arc. */
    const hop = (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * 110 });
    const side = (S, dx) => ({ x: S.x + dx, y: S.y });
    const OFF = SIZE * 0.25;

    return {
      length,
      moments: { first: GO[0], second: GO[1], dream: GO[2] },
      frame: [480, 1720],
      title: { word: 'It can depend', sub: 'Your choice can follow your partner’s.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, 0.2, 0.5, E.out);
        // Your partner lands first; you follow a beat later.
        let P = hop(HOME[1], side(SPOTS[0], OFF), p(lt, GO[0], 0.7));
        P = hop(P, side(SPOTS[1], OFF), p(lt, GO[1], 0.7));
        let Y = hop(HOME[0], side(SPOTS[0], -OFF), p(lt, GO[0] + 0.6, 0.7));
        Y = hop(Y, side(SPOTS[1], -OFF), p(lt, GO[1] + 0.6, 0.7));
        Y = hop(Y, SPOTS[2], p(lt, GO[2], 0.85));
        put(partner, P.x, P.y, inn * out);
        put(you, Y.x, Y.y, inn * out);
        tags.forEach((el, i) => put(el, 0, HOME[i].y + 96, win(lt, 0.3, GO[0] - 0.05, 0.25) * out));
        spots.forEach((S, i) => {
          const u = p(lt, 0.25 + i * 0.12, 0.5, E.outBack);
          const landed = i < 2 ? win(lt, GO[i] + 1.2, i ? GO[2] : GO[1], 0.25) : p(lt, GO[2] + 0.8, 0.3);
          S.ring.style.borderColor = landed > 0.5 ? 'var(--action)' : 'var(--muted)';
          put(S.ring, SPOTS[i].x, SPOTS[i].y, u * lerp(0.5, 1, landed) * out, lerp(0.7, 1, u) * (1 + 0.05 * landed));
          put(S.label, 0, SPOTS[i].y + 150, u * out);
        });
        // In the dream program you are apart, and still on the same list.
        const tied = p(lt, GO[2] + 0.8, 0.4);
        link.setAttribute('x1', P.x - OFF);
        link.setAttribute('y1', P.y + 60);
        link.setAttribute('x2', lerp(P.x - OFF, Y.x - 40, tied));
        link.setAttribute('y2', lerp(P.y + 60, Y.y - 90, tied));
        link.style.opacity = (tied * 0.7 * out).toFixed(3);
        lines.forEach((el, i) => {
          const a = GO[i] + 1.0;
          const b = i < 2 ? GO[i + 1] + 0.7 : length + 1;
          const u = p(lt, a, 0.35, E.out);
          put(el, 0, 1580 + lerp(20, 0, u), u * (1 - p(lt, b, 0.3)) * out);
        });
      },
      // A low note when your partner lands and a higher one when you join them.
      sounds(cue) {
        cue(0.25, 'pop', 500, 0.16);
        [0, 1].forEach((i) => {
          cue(GO[i], 'whoosh', 600, 0.16, { f2: 1200, dur: 0.6, pan: 0.3 });
          cue(GO[i] + 0.65, 'note', penta(3 + i * 2), 0.36, { tau: 0.5, pan: 0.3 });
          cue(GO[i] + 0.6, 'whoosh', 700, 0.14, { f2: 1400, dur: 0.6, pan: -0.3 });
          cue(GO[i] + 1.25, 'note', penta(5 + i * 2), 0.4, { tau: 0.6, pan: -0.3 });
        });
        cue(GO[2], 'whoosh', 500, 0.2, { f2: 1700, dur: 0.8 });
        cue(GO[2] + 0.8, 'note', penta(9), 0.44, { tau: 0.9 });
        cue(GO[2] + 0.88, 'note', penta(12), 0.38, { tau: 0.9 });
      },
    };
  });
})();
