// Small drawing helpers shared by scenes: the partners' circles, a centred line of text
// and a program pill. Positions are in tall-layout pixels (1080 x 1920).
(() => {
  const { h, put } = PW;

  /** One partner's circle (1 or 2), centred on the point it is put at. */
  const dot = (stage, n, size = 100) => {
    const el = h('i.abs', {
      style: `width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px;border-radius:50%;background:var(--partner-${n});mix-blend-mode:multiply`,
    });
    stage.append(el);
    return el;
  };

  PW.kit = {
    dot,
    /** Both circles. at(x, y, gap): gap is the distance between centres in circle widths; 0.5 is the logo. */
    pair(stage, size = 100) {
      const a = dot(stage, 1, size);
      const b = dot(stage, 2, size);
      return {
        a,
        b,
        at(x, y, gap = 0.5, o = 1, s = 1) {
          put(a, x - (gap * size * s) / 2, y, o, s);
          put(b, x + (gap * size * s) / 2, y, o, s);
        },
      };
    },
    /** A line of display text centred across the layout. */
    line(stage, text, style = '') {
      const el = h('div.abs.display', {
        text,
        style: `left:0;width:1080px;text-align:center;font-size:52px;font-weight:600;${style}`,
      });
      stage.append(el);
      return el;
    },
    /** A program pill in a partner's colours (side 0 or 1). */
    chip(stage, side, text, style = '') {
      const el = h(`div.abs.pill.row${side + 1}.c${side + 1}`, {
        text,
        style: `justify-content:center;box-shadow:var(--shadow-soft);font-size:34px;${style}`,
      });
      stage.append(el);
      return el;
    },
  };
})();
