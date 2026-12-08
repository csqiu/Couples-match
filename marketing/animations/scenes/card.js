// Scene "card": plain words in the middle of the screen, for a sentence that has no
// picture of its own yet. Any pairs on screen step back while it shows.
// Parameters: text (one line, or a list of lines), small (a quieter line underneath),
// length (seconds, default 3).
(() => {
  const { h, put, p, E, lerp, win } = PW;

  PW.scene('card', (world, params, { stage }) => {
    const length = params.length ?? 3;
    const lines = [].concat(params.text ?? '');
    const big = h(
      'div.abs.display',
      { style: 'left:90px;width:900px;text-align:center;font-size:92px;font-weight:700;line-height:1.12' },
      lines.map((text) => h('div', { text })),
    );
    const small = h('div.abs.muted', {
      text: params.small ?? '',
      style: 'left:90px;width:900px;text-align:center;font-size:46px;font-weight:500',
    });
    stage.append(big, small);

    return {
      length,
      moments: { shown: 0.5 },
      frame: [560, 1340],
      title: null,
      token(K, lt, st) {
        st.o *= 1 - win(lt, 0, length, 0.3);
      },
      render(lt) {
        const on = win(lt, 0.1, length - 0.05, 0.3);
        const rise = lerp(40, 0, p(lt, 0.1, 0.5, E.out));
        const top = 880 - (lines.length - 1) * 52;
        put(big, 0, top + rise, on);
        put(small, 0, top + lines.length * 104 + 40 + rise, on * p(lt, 0.35, 0.4));
      },
      sounds(cue) {
        cue(0.1, 'pop', 520, 0.24);
      },
    };
  });
})();
