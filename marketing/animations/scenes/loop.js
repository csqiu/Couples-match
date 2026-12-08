// Scene "loop": three pairs come forward with arrows that chase each other in a circle,
// then one arrow flips and the three line up.
// Parameters: question and fixed (the two lines of the badge under the loop).
(() => {
  const { h, svg, put, p, E, lerp, win } = PW;
  const TRI = [
    { x: 540, y: 620 },
    { x: 800, y: 1050 },
    { x: 280, y: 1050 },
  ];
  const LINE = [
    { x: 540, y: 850 },
    { x: 540, y: 1100 },
    { x: 540, y: 600 },
  ];

  PW.scene('loop', (world, params, { stage }) => {
    const length = 3.7;
    world.showTokens();
    // The pairs in final slots 4, 5 and 3. Looked up at render time, once every answer
    // on the storyboard is known.
    let LOOP = null;
    const loopOf = () => (LOOP ||= [4, 5, 3].map((slot) => world.finalAt(slot)));
    const art = svg('svg', { width: 1080, height: 1920, style: 'position:absolute;left:0;top:0' });
    art.innerHTML =
      '<defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>';
    const arrows = [0, 1, 2].map(() => {
      const el = svg('path', { fill: 'none', 'stroke-width': 9, 'stroke-linecap': 'round', 'marker-end': 'url(#ah)' });
      art.append(el);
      return el;
    });
    const badge = h('div.abs.pill.display', {
      style: 'left:0;width:1080px;justify-content:center;font-size:44px;font-weight:600',
    });
    stage.append(art, badge);
    const at = [];

    return {
      length,
      cast: true,
      moments: { caught: 1.2, fixed: 2.0 },
      frame: world.poolFrame,
      title: { n: 4, word: 'Untangle', sub: 'Answers that go in a circle get caught.' },
      token(K, lt, st) {
        const li = loopOf().indexOf(K);
        if (li < 0) return;
        const u = p(lt, 0.1, 0.7, E.inOut) * (1 - p(lt, 3.1, 0.5, E.inOut));
        const line = p(lt, 2.15, 0.65, E.inOut);
        st.x = lerp(st.x, lerp(TRI[li].x, LINE[li].x, line), u);
        st.y = lerp(st.y, lerp(TRI[li].y, LINE[li].y, line), u);
        st.s = lerp(st.s, 130, u);
        at[li] = { x: st.x, y: st.y };
        st.front = st.front || u > 0;
      },
      render(lt) {
        const loopOn = win(lt, 0.6, 3.15, 0.25);
        const fixed = p(lt, 2.0, 0.25);
        arrows.forEach((el, i) => {
          const a = at[i];
          const b = at[(i + 1) % 3];
          if (!a || !b) return;
          const flip = i === 1;
          const from = flip && fixed > 0.5 ? b : a;
          const to = flip && fixed > 0.5 ? a : b;
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const len = Math.hypot(dx, dy) || 1;
          const pad = 120;
          const draw = p(lt, 0.7 + i * 0.25, 0.35, E.out);
          const x1 = from.x + (dx / len) * pad;
          const y1 = from.y + (dy / len) * pad;
          const x2 = lerp(x1, to.x - (dx / len) * pad, draw);
          const y2 = lerp(y1, to.y - (dy / len) * pad, draw);
          el.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
          el.setAttribute('stroke', fixed > 0.5 ? '#3d6838' : '#865611');
          const hide = flip ? p(lt, 2.15, 0.3) : 0;
          el.style.opacity = (
            loopOn *
            (draw > 0 ? 1 : 0) *
            (1 - hide) *
            (flip && fixed > 0 && fixed < 1 ? Math.abs(1 - 2 * fixed) : 1)
          ).toFixed(3);
        });
        const ok = fixed > 0.5;
        badge.textContent = ok
          ? (params.fixed ?? '✓ You decide which answer gives way')
          : (params.question ?? 'A beats B beats C beats A?');
        badge.style.color = ok ? 'var(--band-together)' : 'var(--warn)';
        put(badge, 0, 1270, win(lt, 1.1, 3.3, 0.25));
      },
      // Three notes that do not resolve, then two that do.
      sounds(cue) {
        cue(0.1, 'whoosh', 500, 0.2, { f2: 1500, dur: 0.6 });
        [261.63, 329.63, 369.99].forEach((f, i) => cue(0.7 + i * 0.25, 'note', f, 0.38, { tau: 0.5 }));
        cue(2.0, 'note', 392.0, 0.42, { tau: 0.6 });
        cue(2.12, 'note', 523.25, 0.46, { tau: 0.9 });
        cue(2.15, 'whoosh', 700, 0.14, { f2: 1400, dur: 0.6 });
        cue(3.1, 'whoosh', 1500, 0.16, { f2: 500, dur: 0.5 });
      },
    };
  });
})();
