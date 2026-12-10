// Small drawing helpers shared by scenes: the partners' circles, a centred line of text,
// a program pill and a line of a couple's rank list. Positions are in tall-layout pixels (1080 x 1920).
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
    /**
     * One line of a couple's list: a card with a number, a pill for each partner and a
     * badge on the right (hidden until a scene scales it up). k scales the whole line; w and
     * font set its width and the pills' text size.
     * Returns { el, badge, pills, w, h, slots }; slots are where the two pills sit inside el.
     */
    row(stage, names, { k = 1, num = '', w = 940 * k, font = 36 * k } = {}) {
      const H = 148 * k;
      const pw = (w - 258 * k) / 2;
      const slots = [0, 1].map((side) => ({ x: 118 * k + side * (pw + 50 * k), y: 32 * k, w: pw, h: 84 * k }));
      const badge = h('span', {
        text: '✓',
        style: `position:absolute;right:${14 * k}px;top:${42 * k}px;width:${64 * k}px;height:${64 * k}px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:${38 * k}px;font-weight:600;display:flex;align-items:center;justify-content:center;transform:scale(0)`,
      });
      const pills = slots.map((at, side) =>
        h(`div.pill.row${side + 1}.c${side + 1}`, {
          text: names[side],
          style: `position:absolute;left:${at.x}px;top:${at.y}px;width:${at.w}px;height:${at.h}px;box-sizing:border-box;justify-content:center;font-size:${font}px`,
        }),
      );
      const el = h(
        'div.abs.glass',
        {
          style: `width:${w}px;height:${H}px;border-radius:${40 * k}px;border:${k < 1 ? 3 : 4}px solid var(--glass-border);box-sizing:border-box`,
        },
        [
          h('span.mono', {
            text: num,
            style: `position:absolute;left:0;top:0;width:${118 * k}px;line-height:${H - 8}px;text-align:center;font-size:${44 * k}px;font-weight:600;color:var(--plum-deep)`,
          }),
          ...pills,
          h('span.muted', {
            text: '+',
            style: `position:absolute;left:${slots[0].x + pw}px;top:0;width:${50 * k}px;line-height:${H - 8}px;text-align:center;font-size:${40 * k}px;font-weight:600`,
          }),
          badge,
        ],
      );
      stage.append(el);
      return { el, badge, pills, w, h: H, slots };
    },
    /** A straight bar from point a to point b. show(o, u) draws the first u of it at opacity o. */
    bar(stage, a, b, style = '') {
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const el = h('div.abs', {
        style: `width:${len.toFixed(1)}px;height:5px;margin-top:-2.5px;border-radius:3px;background:var(--action);transform-origin:0 50%;${style}`,
      });
      stage.append(el);
      return {
        el,
        show(o, u = 1) {
          put(el, a.x, a.y, o, 1, angle);
          el.style.clipPath = `inset(0 ${((1 - u) * 100).toFixed(1)}% 0 0)`;
        },
      };
    },
    /** The three lines of the "order doesn't matter" example: the top pair and the two in question. */
    trio(world) {
      const [[a1, a2], [b1, b2]] = world.PROGRAMS.map((list) => list.map((P) => P[0]));
      return { top: [a2, b1], a: [a1, b1], b: [a2, b2] };
    },
  };
})();
