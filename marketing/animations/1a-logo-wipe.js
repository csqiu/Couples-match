// Logo 1A: every look wipes in as a circle growing out of the mark, faster and faster,
// then slows and settles on the default look.
// With window.OPT.cuts (1d-logo-cuts.html) the looks hard-cut instead, and the logo keeps
// one size and one left edge so it does not jump as the fonts change. OPT.names = false
// hides the look names, and OPT.bigUrl shows the web address as a large pill (1e-logo-plain.html).
(() => {
  const { h, look, logo, p, E, lerp, rng, penta, FONTS, PALETTE_NAMES } = PW;
  const stage = document.getElementById('stage');
  const SIZE = 130;
  const OPT = window.OPT || {};
  const CUTS = !!OPT.cuts;
  const NAMES = OPT.names !== false;
  const TOP = 800;

  function scene() {
    const root = h('div.fill.look');
    const b1 = h('i.blob', { style: 'width:1000px;height:1000px;left:-380px;top:-160px;background:var(--blob-1)' });
    const b2 = h('i.blob', { style: 'width:1000px;height:1000px;right:-380px;bottom:-160px;background:var(--blob-2)' });
    const lg = logo(SIZE);
    const wrap = h(
      'div',
      {
        style: `position:absolute;left:0;right:0;top:${TOP}px;display:flex;justify-content:center;will-change:transform`,
      },
      lg,
    );
    const pill = h('div.mono', {
      style:
        'position:absolute;left:0;right:0;top:1050px;text-align:center;font-size:30px;letter-spacing:.06em;color:var(--muted);text-transform:uppercase',
    });
    const tag = h('div.display', {
      text: 'The smart way to couples match.',
      style: 'position:absolute;left:0;right:0;top:1030px;text-align:center;font-size:54px;font-weight:600',
    });
    const url = OPT.bigUrl
      ? h(
          'div',
          { style: 'position:absolute;left:0;right:0;top:1190px;display:flex;justify-content:center' },
          h('span.pill.mono', {
            text: 'getpairwise.app',
            style:
              'padding:26px 56px;font-size:56px;font-weight:600;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-button)',
          }),
        )
      : h('div.mono', {
          text: 'getpairwise.app',
          style: 'position:absolute;left:0;right:0;top:1700px;text-align:center;font-size:34px;color:var(--muted)',
        });
    root.append(b1, b2, wrap, pill, tag, url);
    let key = '';
    const s = { root, lg, wrap, pill, tag, url, b1, b2, fit: 1, width: 0 };
    s.set = (L) => {
      const k = L.font + L.pal + L.dark;
      if (k === key) return;
      key = k;
      look(root, L.font, L.pal, L.dark);
      pill.textContent = `${FONTS[L.font].name} · ${PALETTE_NAMES[L.pal]}`;
      s.width = lg.offsetWidth;
      s.fit = Math.min(1, 900 / s.width);
    };
    return s;
  }
  const A = scene();
  const B = scene();
  stage.append(A.root, B.root);

  // The 15 other looks in a shuffled order, a few of them in dark mode, then the default.
  const rand = rng(11);
  const seq = [];
  for (const font of Object.keys(FONTS))
    for (const pal of Object.keys(PALETTE_NAMES))
      if (font + pal !== 'techsageplum') seq.push({ font, pal, dark: false });
  for (let i = seq.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [seq[i], seq[j]] = [seq[j], seq[i]];
  }
  for (const i of [3, 7, 10, 13]) seq[i].dark = true;
  seq.push({ font: 'tech', pal: 'sageplum', dark: false });

  // When each look arrives: slow, then a flurry, then slow again.
  const n = seq.length - 1;
  const at = [0];
  let clock = 0.55;
  for (let i = 0; i < n; i++) {
    at.push(clock);
    const u = i / (n - 1);
    clock += 0.1 + 0.4 * Math.pow(Math.abs(2 * u - 1), 2.2);
  }
  const LAND = at[n];

  // Sound: a soft note for each look, climbing in a zigzag, then a chord as it lands.
  const sounds = [];
  for (let i = 1; i < n; i++)
    sounds.push({
      t: at[i],
      s: 'note',
      f: penta(3 + Math.floor(i / 2) + (i % 2) * 2),
      v: 0.34,
      tau: 0.16,
      pan: i % 2 ? -0.25 : 0.25,
    });
  [0, 2, 3, 5].forEach((step, k) => sounds.push({ t: LAND + k * 0.045, s: 'note', f: penta(step), v: 0.5, tau: 0.9 }));
  sounds.push({ t: LAND, s: 'thud', f: 65, v: 0.3 });
  sounds.push({ t: LAND + 1.2, s: 'pop', f: 330, v: 0.3 });
  sounds.push({ t: LAND + 1.55, s: 'pop', f: 520, v: 0.3 });
  window.__sounds = sounds;

  // Hard cuts: one scale and one left edge for every font. The default look is centered
  // and the widest font still fits.
  let fixed = null;
  const measure = () => {
    const w = {};
    for (const font of Object.keys(FONTS)) {
      A.set({ font, pal: 'sageplum', dark: false });
      w[font] = A.width;
    }
    const widest = Math.max(...Object.values(w));
    const sc = Math.min(1, 900 / w.tech, 500 / (widest - w.tech / 2));
    fixed = { sc, left: 540 - (w.tech * sc) / 2 };
    for (const S of [A, B]) {
      S.wrap.style.justifyContent = 'flex-start';
      S.wrap.style.left = `${fixed.left.toFixed(1)}px`;
      S.wrap.style.transformOrigin = '0 50%';
    }
  };

  PW.run({
    duration: 8,
    render(t) {
      if (CUTS && !fixed) measure();
      let i = 0;
      while (i < n && t >= at[i + 1]) i++;
      const from = seq[Math.max(0, i - 1)];
      const to = seq[i];
      A.set(from);
      B.set(to);
      const wipeDur = i === n ? 0.75 : Math.min(0.5, (at[i + 1] - at[i]) * 0.95);
      const wipe = i === 0 || CUTS ? 1 : p(t, at[i], wipeDur, i === n ? E.inOut : E.out);
      const pop = i === 0 || CUTS ? 0 : Math.exp(-(t - at[i]) * 10);
      const settle = p(t, LAND + 0.25, 1.1, E.inOut);
      const drift = Math.sin(t * 0.7) * 30;
      for (const S of [A, B]) {
        const sc = fixed ? fixed.sc : S.fit * (1 + 0.06 * pop);
        S.wrap.style.transform = `scale(${sc.toFixed(4)})`;
        S.lg.meet(S === B && i === n ? 1 - settle : 0);
        S.pill.style.opacity = !NAMES ? 0 : S === B && i === n ? (1 - p(t, LAND + 0.2, 0.4)).toFixed(3) : 1;
        const tagIn = S === B && i === n ? p(t, LAND + 0.9, 0.7, E.out) : 0;
        S.tag.style.opacity = tagIn.toFixed(3);
        S.tag.style.transform = `translateY(${lerp(30, 0, tagIn).toFixed(1)}px)`;
        const urlIn = S === B && i === n ? p(t, LAND + 1.4, 0.7, E.out) : 0;
        S.url.style.opacity = urlIn.toFixed(3);
        if (OPT.bigUrl) S.url.style.transform = `translateY(${lerp(30, 0, urlIn).toFixed(1)}px)`;
        S.b1.style.transform = `translate(${drift.toFixed(1)}px,${(-drift * 0.6).toFixed(1)}px)`;
        S.b2.style.transform = `translate(${(-drift).toFixed(1)}px,${(drift * 0.6).toFixed(1)}px)`;
      }
      // The circle grows out of one of the mark's two circles, alternating.
      const left = 540 - (B.width * B.fit) / 2;
      const cx = left + SIZE * B.fit * (i % 2 ? 0.5 : 1.0);
      const cy = TOP + SIZE / 2;
      B.root.style.clipPath =
        wipe >= 1 ? 'none' : `circle(${lerp(SIZE * 0.5, 1650, wipe).toFixed(1)}px at ${cx.toFixed(1)}px ${cy}px)`;
    },
  });
})();
