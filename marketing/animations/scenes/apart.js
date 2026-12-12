// Scene "apart": the two circles of the logo drift apart, with a line for each beat, then
// come back together.
// Parameters: says (the three lines: when they part, after, and when they come back).
(() => {
  const { put, p, E, lerp, win, penta, kit } = PW;

  PW.scene('apart', (world, params, { stage }) => {
    const BREAK = 3.2;
    const SORRY = 5.0;
    const BACK = 7.0;
    const length = 9.6;
    const pair = kit.pair(stage, 240);
    const says = (params.says ?? ['Breaking up.', 'Can’t help you there.', 'Give med school love a chance.']).map(
      (text) =>
        kit.line(
          stage,
          text,
          'left:90px;width:900px;font-size:72px;font-weight:700;line-height:1.15;text-wrap:balance',
        ),
    );
    const WHEN = [BREAK + 0.3, SORRY, BACK, length + 1];

    return {
      length,
      moments: { break: BREAK, sorry: SORRY, back: BACK },
      frame: [440, 1500],
      title: { n: 4, word: 'One more', sub: 'Not really about the match.' },
      render(lt) {
        const out = 1 - p(lt, length - 0.05, 0.3);
        const gap = lerp(0.5, 2.4, p(lt, BREAK, 1.2, E.inOut)) - 1.9 * p(lt, BACK, 0.9, E.inOut);
        pair.at(540, 860, gap, p(lt, 0.2, 0.4) * out);
        says.forEach((el, i) => put(el, 0, 1140, win(lt, WHEN[i] + 0.1, WHEN[i + 1] - 0.05, 0.3) * out));
      },
      // A falling pair of notes as they part, a rising chord as they come back.
      sounds(cue) {
        cue(BREAK, 'note', penta(7), 0.3, { tau: 0.9 });
        cue(BREAK + 0.5, 'note', penta(4), 0.3, { tau: 1.1 });
        cue(SORRY, 'tick', 800, 0.16);
        cue(BACK, 'whoosh', 500, 0.16, { f2: 1300, dur: 0.8 });
        [5, 7, 8].forEach((s, k) => cue(BACK + 0.8 + k * 0.05, 'note', penta(s), 0.34, { tau: 0.9 }));
      },
    };
  });
})();
