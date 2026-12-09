// Scene "swap": two lines of the couple's list trade places, back and forth, while the
// match shown under the list stays the same.
// Parameters: label (the words over the match), same (the closing line).
(() => {
  const { h, put, p, E, lerp, clamp, penta, kit } = PW;
  const Y = [770, 950];
  const SWAPS = [0.9, 1.9, 2.9];
  const MOVE = 0.6;

  PW.scene('swap', (world, params, { stage }) => {
    const length = 4.6;
    const SAME = 3.3;
    const names = kit.trio(world);
    const top = kit.row(stage, names.top, { num: 1 });
    const rows = [names.a, names.b].map((pair) => kit.row(stage, pair));
    const nums = [2, 3].map((n) => {
      const el = h('div.abs.mono', {
        text: n,
        style: 'width:118px;line-height:140px;text-align:center;font-size:44px;font-weight:600;color:var(--plum-deep)',
      });
      stage.append(el);
      return el;
    });
    const result = h(
      'div.abs.glass',
      {
        style:
          'width:940px;height:250px;border-radius:44px;border:5px solid var(--action);box-sizing:border-box;text-align:center',
      },
      [
        h('div.muted', {
          text: params.label ?? 'Their match',
          style: 'margin-top:30px;font-size:36px;font-weight:600',
        }),
        h('div.display', { text: names.top.join(' + '), style: 'margin-top:14px;font-size:84px;font-weight:700' }),
      ],
    );
    stage.append(result);
    const same = kit.line(stage, params.same ?? 'Same match, either order.', 'font-size:58px;font-weight:700');
    /** 0 when the two lines are in their first order, 1 when swapped. */
    const swapped = (lt) => SWAPS.reduce((at, T, i) => at + (i % 2 ? -1 : 1) * p(lt, T, MOVE, E.inOut), 0);

    return {
      length,
      moments: { swap: SWAPS[0], same: SAME },
      frame: [470, 1640],
      title: { word: 'Swap them', sub: 'Does the order change anything?' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, 0.1, 0.45, E.out);
        put(top.el, 70, 560, inn * out);
        const u = swapped(lt);
        const lift = Math.sin(u * Math.PI);
        rows.forEach((R, i) => {
          R.el.style.zIndex = i ? 1 : 2;
          put(R.el, 70 + lift * (i ? -36 : 36), lerp(Y[i], Y[1 - i], u), p(lt, 0.2 + i * 0.1, 0.45, E.out) * out);
        });
        nums.forEach((el, i) => {
          el.style.zIndex = 3;
          put(el, 70, Y[i], p(lt, 0.3, 0.4) * (1 - lift) * out);
        });
        // The match gives a small nod each time the lines land: still the same.
        const nod = SWAPS.reduce((n, T) => n + Math.sin(clamp((lt - T - MOVE) / 0.35) * Math.PI), 0);
        put(result, 70, 1200, p(lt, 0.4, 0.45, E.out) * out, 1 + nod * 0.03);
        const s = p(lt, SAME, 0.45, E.out);
        put(same, 0, 1520 + lerp(24, 0, s), s * out);
      },
      // A swish and a knock for every swap, the same note every time it lands.
      sounds(cue) {
        SWAPS.forEach((T) => {
          cue(T, 'whoosh', 700, 0.14, { f2: 1300, dur: MOVE });
          cue(T + MOVE - 0.03, 'wood', 420, 0.28);
          cue(T + MOVE, 'note', penta(7), 0.3, { tau: 0.5 });
        });
        cue(SAME + 0.1, 'note', penta(10), 0.34, { tau: 0.9 });
      },
    };
  });
})();
