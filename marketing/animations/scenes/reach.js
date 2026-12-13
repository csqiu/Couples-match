// Scene "reach": a made-up result on its own. Each partner's list, large, with a tick
// landing on every program they could get; the rest fade.
// Parameters: can ([[programs partner 1 can get], [partner 2's]], counted from 0).
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const CX = [130, 590];

  PW.scene('reach', (world, params, { stage }) => {
    const P = world.PROGRAMS.map((list) => list.map((x) => x[0]).slice(0, 5));
    const CAN = params.can ?? [
      [0, 1, 2],
      [1, 4],
    ];
    const MINE = 0.8;
    const YOURS = 2.6;
    const length = 5.2;
    const heads = ['Me', 'You'].map((text) => {
      const el = h('div.abs.muted', { text, style: 'width:380px;text-align:center;font-size:40px;font-weight:600' });
      stage.append(el);
      return el;
    });
    const cols = P.map((names, side) =>
      names.map((name, i) => {
        const el = kit.chip(stage, side, name, 'width:380px;height:92px;font-size:40px;box-sizing:border-box');
        const num = h('span.mono', {
          text: i + 1,
          style: 'position:absolute;left:22px;top:22px;font-size:34px;font-weight:600;opacity:0.55',
        });
        const tick = h('span', {
          text: '✓',
          style:
            'position:absolute;right:-22px;top:-14px;width:56px;height:56px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:36px;font-weight:600;display:flex;align-items:center;justify-content:center;transform:scale(0)',
        });
        el.append(num, tick);
        return { el, tick };
      }),
    );

    return {
      length,
      moments: { mine: MINE, yours: YOURS },
      frame: [440, 1500],
      title: { word: 'Make up a result', sub: 'What each of us could get.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        heads.forEach((el, side) => put(el, CX[side], 540, p(lt, 0, 0.35) * out));
        cols.forEach((col, side) => {
          const T = side ? YOURS : MINE;
          const done = p(lt, T + CAN[side].length * 0.3 + 0.3, 0.4);
          col.forEach(({ el, tick }, i) => {
            const k = CAN[side].indexOf(i);
            const inn = p(lt, 0.1 + i * 0.06, 0.4, E.out);
            put(el, CX[side], 620 + i * 124 + lerp(24, 0, inn), inn * (k < 0 ? lerp(1, 0.3, done) : 1) * out);
            tick.style.transform = `scale(${(k < 0 ? 0 : p(lt, T + k * 0.3, 0.3, E.outBack)).toFixed(3)})`;
          });
        });
      },
      sounds(cue) {
        CAN.forEach((list, side) =>
          list.forEach((_, k) => cue((side ? YOURS : MINE) + k * 0.3, 'pop', penta(4 + side * 2 + k), 0.26)),
        );
      },
    };
  });
})();
