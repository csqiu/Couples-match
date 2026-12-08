// Logo 1B: a phone showing the landing screen. The looks spin past like a slot-machine
// reel and it lands on the default look.
(() => {
  const { h, svg, look, logo, p, E, clamp, lerp, rng, FONTS, PALETTE_NAMES } = PW;
  const stage = document.getElementById('stage');
  stage.classList.add('wash');
  const PW_ = 720;
  const PH = 1480;
  const BEZEL = 18;
  const SW = PW_ - BEZEL * 2;
  const SH = PH - BEZEL * 2;

  const rand = rng(5);
  const seq = [];
  for (const font of Object.keys(FONTS))
    for (const pal of Object.keys(PALETTE_NAMES))
      if (font + pal !== 'techsageplum') seq.push({ font, pal, dark: false });
  for (let i = seq.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [seq[i], seq[j]] = [seq[j], seq[i]];
  }
  for (const i of [2, 6, 11]) seq[i].dark = true;
  seq.push({ font: 'tech', pal: 'sageplum', dark: false });

  const PAIRS = [
    ['UCSF', 'Stanford', 'Together', 'together'],
    ['Penn', 'CHOP', 'Together', 'together'],
    ['Duke', 'UNC', '11 mi', 'commutable'],
  ];
  function screen(L) {
    const lg = logo(92);
    const root = h(
      'div.look',
      { style: `position:absolute;left:0;top:0;width:${SW}px;height:${SH}px;overflow:hidden` },
      [
        h('i.blob', {
          style: 'width:560px;height:560px;left:-200px;top:-120px;background:var(--blob-1);filter:blur(70px)',
        }),
        h('i.blob', {
          style: 'width:560px;height:560px;right:-220px;bottom:-140px;background:var(--blob-2);filter:blur(70px)',
        }),
        h('div.mono', { text: '9:41', style: 'position:absolute;left:56px;top:34px;font-size:28px;font-weight:600' }),
        h('div', { style: 'position:absolute;left:0;right:0;top:330px;display:flex;justify-content:center' }, lg),
        h('div.display', {
          text: 'The smart way to couples match.',
          style:
            'position:absolute;left:70px;right:70px;top:500px;text-align:center;font-size:54px;line-height:1.08;font-weight:600;text-wrap:balance',
        }),
        h(
          'div.glass',
          {
            style:
              'position:absolute;left:44px;right:44px;top:760px;padding:26px 28px;display:flex;flex-direction:column;gap:22px',
          },
          PAIRS.map(([a, b, band, kind], i) =>
            h('div', { style: 'display:flex;align-items:center;gap:18px;font-size:32px;font-weight:600' }, [
              h('span.mono', { text: i + 1, style: 'width:28px;font-size:28px;color:var(--plum-deep)' }),
              h('span', { style: 'flex:1', html: `<span class="c1">${a}</span> · <span class="c2">${b}</span>` }),
              h('span.pill', {
                text: band,
                style: `padding:8px 20px;font-size:24px;color:var(--band-${kind});background:color-mix(in srgb, var(--band-${kind}) 13%, transparent)`,
              }),
            ]),
          ),
        ),
        h(
          'div',
          { style: 'position:absolute;left:0;right:0;top:1130px;display:flex;justify-content:center' },
          h('span.pill', {
            text: 'Get started',
            style:
              'padding:26px 60px;font-size:34px;background:var(--action);color:var(--action-fg);box-shadow:var(--shadow-button)',
          }),
        ),
      ],
    );
    look(root, L.font, L.pal, L.dark);
    return { root, lg };
  }

  const X = (1080 - PW_) / 2;
  const Y = 170;
  const blur = svg('feGaussianBlur', { stdDeviation: '0 0' });
  const defs = svg('svg', { width: 0, height: 0, style: 'position:absolute' });
  const filter = svg('filter', { id: 'mb', x: '0', y: '-10%', width: '100%', height: '120%' });
  filter.append(blur);
  defs.append(filter);
  const reel = h('div', {
    style: `position:absolute;left:0;top:0;width:${SW}px;filter:url(#mb);will-change:transform`,
  });
  const screens = seq.map(screen);
  screens.forEach((s) => reel.append(s.root));
  const glassShine = h('div', {
    style:
      'position:absolute;inset:0;border-radius:92px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.08);pointer-events:none',
  });
  const island = h('div', {
    style:
      'position:absolute;left:50%;top:26px;width:190px;height:48px;margin-left:-95px;border-radius:30px;background:#0c0d0e',
  });
  const inner = h(
    'div',
    {
      style: `position:absolute;left:${BEZEL}px;top:${BEZEL}px;width:${SW}px;height:${SH}px;border-radius:92px;overflow:hidden;background:var(--bg)`,
    },
    [reel, island, glassShine],
  );
  const phone = h(
    'div',
    {
      style: `position:absolute;left:${X}px;top:${Y}px;width:${PW_}px;height:${PH}px;border-radius:110px;background:#17191b;box-shadow:0 60px 120px -40px rgba(20,25,20,.55), 0 0 0 3px #2c2f33 inset;will-change:transform`,
    },
    inner,
  );
  const name = h('span');
  const dots = h('span', { style: 'display:flex;gap:10px' }, [
    h('i', { style: 'width:26px;height:26px;border-radius:50%;background:var(--partner-1)' }),
    h('i', { style: 'width:26px;height:26px;border-radius:50%;background:var(--partner-2)' }),
    h('i', { style: 'width:26px;height:26px;border-radius:50%;background:var(--action)' }),
  ]);
  const label = h(
    'div',
    { style: 'position:absolute;left:0;right:0;top:1722px;display:flex;justify-content:center' },
    h('div.glass.pill.display', { style: 'gap:22px;padding:22px 40px;font-size:36px;border-radius:999px' }, [
      dots,
      name,
    ]),
  );
  stage.append(defs, phone, label);

  const START = 0.7;
  const SPIN = 4.9;
  const N = seq.length - 1;
  const pos = (t) => {
    const u = clamp((t - START) / SPIN);
    return lerp(E.inOut(u), E.outBack(u), u) * N;
  };
  let shown = -1;
  PW.run({
    duration: 8,
    render(t) {
      const at = pos(t);
      const speed = Math.abs(at - pos(t - 1 / 30)) * SH;
      blur.setAttribute('stdDeviation', `0 ${Math.min(36, speed * 0.1).toFixed(1)}`);
      screens.forEach((s, i) => {
        const y = (i - at) * SH;
        const on = Math.abs(y) < SH * 1.2;
        s.root.style.display = on ? 'block' : 'none';
        if (on) s.root.style.transform = `translateY(${y.toFixed(1)}px)`;
      });
      const i = clamp(Math.round(at), 0, N);
      if (i !== shown) {
        shown = i;
        const L = seq[i];
        look(stage, L.font, L.pal, L.dark);
        name.textContent = `${FONTS[L.font].name} · ${PALETTE_NAMES[L.pal]}`;
      }
      const landed = START + SPIN;
      screens[N].lg.meet(1 - p(t, landed - 0.5, 1.1, E.inOut));
      const intro = p(t, 0, 0.8, E.outQuint);
      const bump = Math.exp(-Math.max(0, t - landed) * 6) * Math.sin(Math.max(0, t - landed) * 14) * 0.012;
      phone.style.transform = `translateY(${lerp(120, 0, intro).toFixed(1)}px) scale(${(lerp(0.94, 1, intro) + bump).toFixed(4)})`;
      phone.style.opacity = p(t, 0, 0.4).toFixed(3);
      label.style.opacity = p(t, 0.3, 0.5).toFixed(3);
      label.style.transform = `scale(${(1 + (t > landed ? Math.exp(-(t - landed) * 7) * 0.08 : 0)).toFixed(4)})`;
    },
  });
})();
