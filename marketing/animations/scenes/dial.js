// Scene "dial": a slider from "a little" to "a lot". As the knob moves, the pair's circles
// move apart or together, so the slider reads as how much being together counts.
// Parameters: ask (the line before the knob moves), stops ([[label, position 0..1], ...]).
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const SIZE = 240;
  const X0 = 190;
  const WIDTH = 700;
  const TRACK = 1240;

  PW.scene('dial', (world, params, { stage }) => {
    const length = 5.6;
    const STOPS = params.stops ?? [
      ['A little.', 0.05],
      ['A lot.', 0.95],
      ['Or somewhere in between.', 0.56],
    ];
    const GO = STOPS.map((S, i) => 1.8 + i * 1.05);
    const MOVE = 0.65;
    const track = h('div.abs', {
      style: `left:${X0}px;top:${TRACK}px;width:${WIDTH}px;height:22px;border-radius:11px;background:var(--border)`,
    });
    const fill = h('div.abs', {
      style: `left:${X0}px;top:${TRACK}px;height:22px;border-radius:11px;background:var(--accent)`,
    });
    const knob = h('div.abs', {
      style:
        'width:88px;height:88px;margin:-44px 0 0 -44px;border-radius:50%;background:var(--action);box-shadow:var(--shadow-button)',
    });
    stage.append(track, fill, knob);
    const ends = ['A little', 'A lot'].map((text, i) => {
      const el = h('div.abs.muted', {
        text,
        style: `left:${X0 + i * WIDTH - 150}px;width:300px;text-align:center;font-size:42px;font-weight:600`,
      });
      stage.append(el);
      return el;
    });
    const pair = kit.pair(stage, SIZE);
    const ask = kit.line(stage, params.ask ?? 'How much does together count?');
    const says = STOPS.map(([text]) => kit.line(stage, text, 'font-size:58px;font-weight:700'));
    const valueAt = (lt) => STOPS.reduce((v, S, i) => lerp(v, S[1], p(lt, GO[i], MOVE)), 0.5);

    return {
      length,
      moments: { little: GO[0], lot: GO[1], between: GO[2] },
      frame: [580, 1600],
      title: { word: 'Your call', sub: 'How much being together counts is up to you.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, 0.2, 0.5, E.out);
        const v = valueAt(lt);
        pair.at(540, 840, lerp(2.5, 0.5, v), inn * out);
        put(track, 0, 0, inn * out);
        fill.style.width = `${(v * WIDTH).toFixed(1)}px`;
        put(fill, 0, 0, inn * out);
        put(knob, X0 + v * WIDTH, TRACK + 11, inn * out, lerp(0.6, 1, p(lt, 0.3, 0.4, E.outBack)));
        ends.forEach((el) => put(el, 0, TRACK + 76, inn * out));
        put(ask, 0, 1450, inn * (1 - p(lt, GO[0] - 0.1, 0.3)) * out);
        says.forEach((el, i) => {
          const u = p(lt, GO[i] + 0.2, 0.35, E.out);
          const gone = i < says.length - 1 ? p(lt, GO[i + 1] - 0.05, 0.25) : 0;
          put(el, 0, 1444 + lerp(20, 0, u), u * (1 - gone) * out);
        });
      },
      // The knob ticks along the track and a note marks each stop.
      sounds(cue) {
        cue(0.3, 'pop', 480, 0.2);
        STOPS.forEach((S, i) => {
          for (let k = 0; k < 5; k++) cue(GO[i] + k * 0.11, 'tick', 1100 + (i === 1 ? k : -k) * 90, 0.12);
          cue(GO[i] + MOVE, 'note', penta([4, 9, 7][i % 3]), 0.38, { tau: 0.6 });
        });
      },
    };
  });
})();
