// Scene "sheet": a plain spreadsheet, three columns filling in row by row.
// Parameters: heads (the three column headings), rows (how many, default 7).
(() => {
  const { h, put, p, E, penta } = PW;
  const CW = 280;
  const RH = 104;

  PW.scene('sheet', (world, params, { stage }) => {
    const HEADS = params.heads ?? ['Me', 'You', 'Match'];
    const ROWS = params.rows ?? 7;
    const FILL = 0.7;
    const EACH = 0.26;
    const length = FILL + ROWS * EACH + 1.4;
    const cells = [];
    const grid = h('div.abs.glass', {
      style: `width:${CW * 3}px;height:${RH * (ROWS + 1)}px;border-radius:36px;border:4px solid var(--glass-border);box-sizing:border-box;overflow:hidden`,
    });
    for (let r = 0; r <= ROWS; r++)
      for (let c = 0; c < 3; c++) {
        const bar = r
          ? h(`div.pill${c < 2 ? `.row${c + 1}.c${c + 1}` : ''}`, {
              style: `width:${150 + ((r * 37 + c * 53) % 70)}px;height:44px;box-sizing:border-box;transform-origin:left center;${c === 2 ? 'background:var(--action)' : ''}`,
            })
          : h('div.display', { text: HEADS[c], style: 'font-size:40px;font-weight:700' });
        grid.append(
          h(
            'div',
            {
              style: `position:absolute;left:${c * CW}px;top:${r * RH}px;width:${CW}px;height:${RH}px;box-sizing:border-box;border-right:${c < 2 ? 3 : 0}px solid var(--glass-border);border-bottom:${r < ROWS ? 3 : 0}px solid var(--glass-border);display:flex;align-items:center;padding-left:34px`,
            },
            bar,
          ),
        );
        if (r) cells.push({ bar, at: FILL + (r - 1) * EACH + c * 0.07 });
      }
    stage.append(grid);

    return {
      length,
      moments: { fill: FILL },
      frame: [520, 1500],
      title: null,
      render(lt) {
        const inn = p(lt, 0, 0.45, E.out);
        put(grid, 540 - (CW * 3) / 2, 560 + (1 - inn) * 40, inn * (1 - p(lt, length - 0.05, 0.3)));
        cells.forEach((C) => (C.bar.style.transform = `scaleX(${p(lt, C.at, 0.25, E.out).toFixed(3)})`));
      },
      sounds(cue) {
        for (let r = 0; r < ROWS; r++) cue(FILL + r * EACH, 'tick', 900 + r * 70, 0.16);
        cue(FILL + ROWS * EACH + 0.1, 'note', penta(7), 0.26, { tau: 0.6 });
      },
    };
  });
})();
