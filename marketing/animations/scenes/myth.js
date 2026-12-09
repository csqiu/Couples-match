// Scene "myth": a pair shut inside a ring marked "same city". The ring breaks and the
// circles show they can sit at any distance.
// Parameters: before, after (the line under the ring, before and after it breaks).
(() => {
  const { h, put, p, E, lerp, win, penta, kit } = PW;
  const SIZE = 190;
  const CX = 540;
  const CY = 900;

  PW.scene('myth', (world, params, { stage }) => {
    const length = 5.2;
    const FLEX = 2.6;
    const ring = h('div.abs', {
      style:
        'width:540px;height:540px;margin:-270px 0 0 -270px;border-radius:50%;border:7px dashed var(--muted);box-sizing:border-box',
    });
    const span = h('div.abs', { style: 'height:6px;margin-top:-3px;border-radius:3px;background:var(--muted)' });
    stage.append(ring, span);
    const pair = kit.pair(stage, SIZE);
    const before = kit.line(stage, params.before ?? 'Same city, or nothing?', 'font-size:58px;color:var(--muted)');
    const after = kit.line(stage, params.after ?? 'More flexible than that.', 'font-size:62px;font-weight:700');
    /** Distance between the circles, in circle widths: together, far apart, nearer, in between. */
    const gapAt = (lt) => {
      const far = lerp(0.5, 2.5, p(lt, FLEX, 0.6, E.outBack));
      const near = lerp(far, 0.95, p(lt, FLEX + 0.85, 0.6));
      return lerp(near, 1.75, p(lt, FLEX + 1.6, 0.6));
    };

    return {
      length,
      moments: { flex: FLEX },
      frame: [540, 1420],
      title: { word: 'Same city?', sub: 'It does not have to be all or nothing.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, 0.2, 0.55, E.out);
        const broke = p(lt, FLEX, 0.55, E.out);
        put(
          ring,
          CX,
          CY,
          inn * (1 - broke) * 0.7 * out,
          lerp(0.8, 1, p(lt, 0.2, 0.6, E.outBack)) * lerp(1, 1.9, broke),
        );
        const gap = gapAt(lt);
        pair.at(CX, CY, gap, inn * out);
        // A bar between the circles once they are apart.
        const width = Math.max(0, (gap - 1) * SIZE - 36);
        span.style.width = `${width.toFixed(1)}px`;
        put(span, CX - width / 2, CY, (width > 8 ? 0.55 : 0) * broke * out);
        put(before, 0, 1270, win(lt, 0.7, FLEX, 0.3) * out);
        const u = p(lt, FLEX + 0.25, 0.4, E.out);
        put(after, 0, 1266 + lerp(24, 0, u), u * out);
      },
      // The ring closes with a low knock, breaks, and the circles spring apart and back.
      sounds(cue) {
        cue(0.2, 'whoosh', 700, 0.16, { f2: 400, dur: 0.5 });
        cue(0.65, 'thud', 80, 0.22);
        cue(FLEX, 'wood', 520, 0.3);
        cue(FLEX, 'whoosh', 500, 0.24, { f2: 1700, dur: 0.6 });
        [9, 6, 8].forEach((step, k) => cue(FLEX + 0.4 + k * 0.8, 'note', penta(step), 0.34, { tau: 0.5 }));
      },
    };
  });
})();
