// Scene "half": one row of a couple's list where one pill is a program and the other is a
// grey "No Match" pill, with the NRMP code for No Match under it.
// Parameters: program (which of partner 1's programs, counted from 0), code, says, small.
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;

  PW.scene('half', (world, params, { stage }) => {
    const length = 6.4;
    const ROW = 0.5;
    const CODE = 3.4;
    const name = world.PROGRAMS[0][params.program ?? 0][0];
    const R = kit.row(stage, [name, 'No Match'], { num: '' });
    const grey = R.pills[1];
    PW.noMatchPill(grey);
    grey.style.borderWidth = '3px';
    const says = kit.line(stage, params.says ?? 'One of you matches. One does not.', 'font-size:50px');
    const small = h('div.abs.muted', {
      text: params.small ?? 'The No Match code',
      style: 'left:0;width:1080px;text-align:center;font-size:40px;font-weight:600',
    });
    const code = h('div.abs.mono', {
      text: params.code ?? '999999999',
      style: 'left:0;width:1080px;text-align:center;font-size:120px;font-weight:600;letter-spacing:4px',
    });
    stage.append(small, code);

    return {
      length,
      moments: { row: ROW, code: CODE },
      frame: [520, 1420],
      title: { word: "There's a fix", sub: 'A lot of couples forget it.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const u = p(lt, ROW, 0.5, E.out);
        put(R.el, 70, 640 + lerp(40, 0, u), u * out);
        // The second pill turns from blank to No Match with a small bump.
        const g = p(lt, ROW + 0.7, 0.35, E.outBack);
        grey.style.transform = `scale(${lerp(0.8, 1, g).toFixed(3)})`;
        grey.style.opacity = Math.min(1, g * 2).toFixed(3);
        put(says, 0, 850, p(lt, ROW + 1.1, 0.4) * out);
        put(small, 0, 1060, p(lt, CODE - 0.2, 0.4) * out);
        const c = p(lt, CODE, 0.45, E.out);
        put(code, 0, 1120 + lerp(30, 0, c), c * out);
      },
      // The row lands, the No Match pill knocks in, and nine quick ticks spell the code.
      sounds(cue) {
        cue(ROW, 'whoosh', 600, 0.16, { f2: 1300, dur: 0.5 });
        cue(ROW + 0.8, 'wood', 300, 0.3);
        for (let i = 0; i < 9; i++) cue(CODE + i * 0.05, 'tick', 1200, 0.16);
        cue(CODE + 0.5, 'note', penta(6), 0.36, { tau: 0.7 });
      },
    };
  });
})();
