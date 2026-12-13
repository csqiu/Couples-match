// Scene "ending": everything clears, the top pair becomes the logo's mark, and the name,
// tagline and web address come in.
// Parameters: tagline, address, look ([font id, colour scheme id] from the warm-up: the
// whole ending wears that look instead of the default).
(() => {
  const { h, logo, p, E, lerp, penta, look } = PW;

  PW.scene('ending', (world, params, { stage }) => {
    const length = 4.4;
    const big = logo(130);
    const wrap = h('div.abs', { style: 'left:0;top:800px;width:1080px;display:flex;justify-content:center' }, big);
    const tag = h('div.display', {
      text: params.tagline ?? 'The smart way to couples match.',
      style: 'position:absolute;left:0;right:0;top:1030px;text-align:center;font-size:54px;font-weight:600',
    });
    const url = h(
      'div',
      { style: 'position:absolute;left:0;right:0;top:1190px;display:flex;justify-content:center' },
      h('span.pill.mono', {
        text: params.address ?? 'getpairwise.app',
        style:
          'padding:26px 56px;font-size:56px;font-weight:600;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-button)',
      }),
    );
    // With a look, the ending sits on its own full-screen sheet in that look's colours.
    const sheet = params.look
      ? h('div.abs', {
          style:
            'left:0;top:0;width:1080px;height:1920px;background:var(--bg);color:var(--text);z-index:10;box-shadow:0 0 0 400px var(--bg)',
        })
      : null;
    if (sheet) {
      look(sheet, params.look[0], params.look[1]);
      sheet.append(wrap, tag, url);
      stage.append(sheet);
    } else stage.append(wrap, tag, url);
    let markX = 0;

    return {
      length,
      moments: { logo: 0.9, address: 2.0 },
      frame: [740, 1340],
      title: null,
      token(K, lt, st) {
        // The top pair becomes the logo's mark, the rest fade.
        if (world.finalRank()[K.k] === 0) {
          const endIn = p(lt, 0, 0.9, E.inOut);
          st.x = lerp(st.x, markX, endIn);
          st.y = lerp(st.y, 865, endIn);
          st.s = lerp(st.s, 130, endIn);
          st.g = lerp(st.g, 0.5, endIn);
          st.o *= 1 - p(lt, 0.9, 0.15);
        } else st.o *= 1 - p(lt, 0, 0.5);
      },
      prepare() {
        if (!markX) markX = 540 - big.offsetWidth / 2 + 130 * 0.75;
      },
      render(lt) {
        if (sheet) sheet.style.opacity = p(lt, 0, 0.25).toFixed(3);
        const wordIn = p(lt, 0.75, 0.5, E.out);
        wrap.style.opacity = p(lt, 0.9, 0.15).toFixed(3);
        big.word.style.opacity = wordIn.toFixed(3);
        big.word.style.transform = `translateX(${lerp(-30, 0, wordIn).toFixed(1)}px)`;
        tag.style.opacity = p(lt, 1.0, 0.5, E.out).toFixed(3);
        const urlIn = p(lt, 1.3, 0.6, E.out);
        url.style.opacity = urlIn.toFixed(3);
        url.style.transform = `translateY(${lerp(30, 0, urlIn).toFixed(1)}px)`;
      },
      // The top pair lands as the logo.
      sounds(cue) {
        cue(0, 'whoosh', 1500, 0.22, { f2: 400, dur: 0.9 });
        [0, 2, 3, 5].forEach((step, k) => cue(0.9 + k * 0.045, 'note', penta(step), 0.5, { tau: 1.0 }));
        cue(0.9, 'thud', 65, 0.3);
        cue(1.45, 'pop', 520, 0.3);
      },
    };
  });
})();
