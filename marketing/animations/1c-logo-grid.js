// Logo 1C: all sixteen looks as a grid of logo tiles. A highlight skips around the grid,
// slows, lands on the default look, and that tile grows to fill the screen.
(() => {
  const { h, look, logo, p, E, lerp, rng, FONTS, PALETTE_NAMES } = PW;
  const stage = document.getElementById('stage');
  look(stage, 'tech', 'sageplum');
  stage.style.background = '#e9ece2';
  const fonts = Object.keys(FONTS);
  const pals = Object.keys(PALETTE_NAMES);
  const TW = 228;
  const TH = 330;
  const GAP = 24;
  const GX = (1080 - (TW * 4 + GAP * 3)) / 2;
  const GY = 300;

  const title = h('div.display', {
    text: '16 looks. Pick yours.',
    style: 'position:absolute;left:0;right:0;top:150px;text-align:center;font-size:64px;font-weight:600',
  });
  stage.append(title);

  const tiles = [];
  fonts.forEach((font, r) =>
    pals.forEach((pal, c) => {
      const lg = logo(34);
      const mark = logo(74, '');
      const el = h(
        'div.abs.look',
        {
          style: `width:${TW}px;height:${TH}px;border-radius:34px;overflow:hidden;border:2px solid var(--border);box-shadow:var(--shadow-soft)`,
        },
        [
          h('i.blob', {
            style: 'width:240px;height:240px;left:-90px;top:-70px;background:var(--blob-1);filter:blur(36px)',
          }),
          h('i.blob', {
            style: 'width:240px;height:240px;right:-100px;bottom:-80px;background:var(--blob-2);filter:blur(36px)',
          }),
          h('div', { style: 'position:absolute;left:0;right:0;top:92px;display:flex;justify-content:center' }, mark),
          h('div', { style: 'position:absolute;left:0;right:0;top:200px;display:flex;justify-content:center' }, lg),
        ],
      );
      look(el, font, pal);
      lg.mark.style.display = 'none';
      lg.style.transform = `scale(${font === 'wide' ? 0.78 : 1})`;
      const ring = h('div.abs', {
        style: `width:${TW + 20}px;height:${TH + 20}px;border-radius:44px;border:8px solid #232620`,
      });
      stage.append(el, ring);
      tiles.push({ el, ring, r, c, x: GX + c * (TW + GAP), y: GY + r * (TH + GAP), font, pal });
    }),
  );
  const HOME = fonts.indexOf('tech') * 4 + pals.indexOf('sageplum');

  // The highlight's path: quick hops that slow down, ending on the default look.
  const rand = rng(23);
  const hops = [];
  let last = -1;
  for (let i = 0; i < 21; i++) {
    let k;
    do k = Math.floor(rand() * 16);
    while (k === last || (i > 16 && k === HOME));
    hops.push(k);
    last = k;
  }
  hops.push(HOME);
  const hopAt = [];
  let clock = 1.7;
  hops.forEach((_, i) => {
    hopAt.push(clock);
    clock += 0.07 + 0.42 * Math.pow(i / (hops.length - 1), 3.2);
  });
  const LAND = hopAt[hopAt.length - 1];
  const GROW = LAND + 0.75;

  // The final full-screen logo, revealed through a hole that starts as the tile.
  const big = logo(130);
  const tag = h('div.display', {
    text: 'The smart way to couples match.',
    style: 'position:absolute;left:0;right:0;top:1030px;text-align:center;font-size:54px;font-weight:600',
  });
  const url = h('div.mono', {
    text: 'getpairwise.app',
    style: 'position:absolute;left:0;right:0;top:1700px;text-align:center;font-size:34px;color:var(--muted)',
  });
  const bigWrap = h('div.abs', { style: 'left:0;top:0;width:1080px;display:flex;justify-content:center' }, big);
  const b1 = h('i.blob', { style: 'width:1000px;height:1000px;left:-380px;top:-160px;background:var(--blob-1)' });
  const b2 = h('i.blob', { style: 'width:1000px;height:1000px;right:-380px;bottom:-160px;background:var(--blob-2)' });
  const final = h('div.fill.look', {}, [b1, b2, bigWrap, tag, url]);
  look(final, 'tech', 'sageplum');
  stage.append(final);

  PW.run({
    duration: 8,
    render(t) {
      let cur = -1;
      let hop = -1;
      for (let i = 0; i < hops.length; i++)
        if (t >= hopAt[i]) {
          cur = hops[i];
          hop = i;
        }
      title.style.opacity = (p(t, 0.1, 0.5) * (1 - p(t, GROW, 0.3))).toFixed(3);
      tiles.forEach((T, i) => {
        const delay = 0.25 + (T.r + T.c) * 0.11 + ((i * 7) % 5) * 0.02;
        const pop = p(t, delay, 0.55, E.outBack);
        const since = i === cur ? t - hopAt[hop] : 9;
        const bump = Math.exp(-since * 9) * 0.1;
        const dim = t > LAND && i !== HOME ? lerp(1, 0.35, p(t, LAND, 0.5)) : 1;
        const s = pop * (1 + bump);
        T.el.style.transform = `translate(${T.x}px,${T.y}px) scale(${s.toFixed(4)})`;
        T.el.style.opacity = (p(t, delay, 0.2) * dim).toFixed(3);
        T.el.style.zIndex = i === cur ? 2 : 1;
        T.ring.style.transform = `translate(${T.x - 10}px,${T.y - 10}px) scale(${(1 + bump).toFixed(4)})`;
        T.ring.style.opacity = i === cur ? 1 : 0;
        T.ring.style.zIndex = 3;
      });
      const g = p(t, GROW, 0.9, E.inOut);
      const H = tiles[HOME];
      final.style.display = g > 0 ? 'block' : 'none';
      final.style.zIndex = 5;
      const l = lerp(H.x, 0, g);
      const tp = lerp(H.y, 0, g);
      const r = lerp(1080 - H.x - TW, 0, g);
      const b = lerp(1920 - H.y - TH, 0, g);
      final.style.clipPath =
        g >= 1
          ? 'none'
          : `inset(${tp.toFixed(1)}px ${r.toFixed(1)}px ${b.toFixed(1)}px ${l.toFixed(1)}px round ${lerp(34, 0, g).toFixed(1)}px)`;
      const cx = lerp(H.x + TW / 2 - 540, 0, g);
      const cy = lerp(H.y + 110, 800, g);
      bigWrap.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px) scale(${lerp(0.42, 1, g).toFixed(4)})`;
      final.style.opacity = p(t, GROW, 0.18).toFixed(3);
      const tagIn = p(t, GROW + 1.1, 0.7, E.out);
      tag.style.opacity = tagIn.toFixed(3);
      tag.style.transform = `translateY(${lerp(30, 0, tagIn).toFixed(1)}px)`;
      url.style.opacity = p(t, GROW + 1.5, 0.7, E.out).toFixed(3);
    },
  });
  window.__info = { LAND, GROW };
})();
