// Shared helpers for the animation pages. Each page calls PW.run({ duration, render }):
// render(t) draws the frame at t seconds from scratch, so the same page plays live in a
// browser and renders frame by frame to video (render.mjs). A page can also set
// window.__sounds, a list of sound cues that render.mjs turns into the sound track (sound.mjs).
(() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const E = {
    lin: (p) => p,
    in: (p) => p * p * p,
    out: (p) => 1 - Math.pow(1 - p, 3),
    inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    outQuint: (p) => 1 - Math.pow(1 - p, 5),
    outBack: (p) => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2),
    outElastic: (p) =>
      p === 0 || p === 1 ? p : Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
    outBounce: (p) => {
      const n = 7.5625;
      const d = 2.75;
      if (p < 1 / d) return n * p * p;
      if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
      if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
      return n * (p -= 2.625 / d) * p + 0.984375;
    },
  };
  /** Progress 0..1 of a move that starts at t0 and lasts dur, eased. */
  const p = (t, t0, dur, ease = E.inOut) => ease(clamp((t - t0) / dur));
  /** 1 while t is in [a, b], fading in and out over `fade` seconds. */
  const win = (t, a, b, fade = 0.3) => clamp((t - a) / fade) * clamp((b - t) / fade);
  /** Seeded random numbers, so every render is identical. */
  const rng = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

  const FONTS = {
    tech: { name: 'Technical', display: 'Space Grotesk', sans: 'IBM Plex Sans' },
    quirky: { name: 'Quirky modern', display: 'Bricolage Grotesque', sans: 'Inter' },
    bookish: { name: 'Bookish & handmade', display: 'Young Serif', sans: 'Karla' },
    wide: { name: 'Wide & playful', display: 'Unbounded', sans: 'Albert Sans' },
  };
  const PALETTE_NAMES = {
    sageplum: 'Sage & Plum',
    scrubs: 'Scrubs',
    paperpencil: 'Paper & Pencil',
    sunset: 'Sunset Commute',
  };

  /** Give an element (and everything inside it) a look: fonts and palette tokens. */
  function look(el, font = 'tech', palette = 'sageplum', dark = false) {
    const vars = window.PALETTES[palette][dark ? 'dark' : 'light'];
    for (const k in vars) el.style.setProperty(k, vars[k]);
    el.style.setProperty('--logo-blend', dark ? 'screen' : 'multiply');
    el.style.setProperty('--display', `'${FONTS[font].display}'`);
    el.style.setProperty('--sans', `'${FONTS[font].sans}'`);
    return el;
  }

  /** h('div.a.b', { style, text, html, ... }, children) */
  function h(spec, props = {}, kids = []) {
    const [tag, ...cls] = spec.split('.');
    const el = document.createElement(tag || 'div');
    if (cls.length) el.className = cls.join(' ');
    for (const k in props) {
      if (k === 'style') el.style.cssText = props[k];
      else if (k === 'text') el.textContent = props[k];
      else if (k === 'html') el.innerHTML = props[k];
      else el.setAttribute(k, props[k]);
    }
    for (const c of [].concat(kids)) if (c) el.append(c);
    return el;
  }
  const svg = (tag, attrs = {}) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  };

  /** Place an element: x, y in px, scale, rotation in degrees, opacity. */
  function put(el, x, y, o = 1, s = 1, r = 0, sy = s) {
    el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)},${sy.toFixed(4)})`;
    el.style.opacity = o <= 0.001 ? 0 : o.toFixed(3);
  }

  /** The mark and wordmark. size is the circle (and text) size in px. */
  function logo(size, word = 'Pairwise') {
    const a = h('i');
    const b = h('i');
    const mark = h('span.mark', {}, [a, b]);
    const text = h('span', { text: word });
    const el = h('span.logo', { style: `--s:${size}px` }, [mark, word ? text : null]);
    /** gap 0 = resting, 1 = circles pulled apart (they "meet" as it returns to 0). */
    el.meet = (gap) => {
      a.style.transform = `translateX(${(-0.45 * size * gap).toFixed(2)}px)`;
      b.style.transform = `translateX(${(0.45 * size * gap).toFixed(2)}px)`;
    };
    el.mark = mark;
    el.word = text;
    return el;
  }

  const FAMILIES = [
    ['Space Grotesk', [500, 600, 700]],
    ['IBM Plex Sans', [400, 500, 600]],
    ['IBM Plex Mono', [400, 500, 600]],
    ['Bricolage Grotesque', [600, 700]],
    ['Inter', [400, 600]],
    ['Young Serif', [400]],
    ['Karla', [400, 600]],
    ['Unbounded', [600, 700]],
    ['Albert Sans', [400, 600]],
  ];

  function run({ duration, render, hold = 1 }) {
    const stage = document.getElementById('stage');
    const q = new URLSearchParams(location.search);
    const capture = q.has('capture');
    if (q.get('captions') === '0') stage.classList.add('nocap');
    const fit = () => {
      const W = stage.offsetWidth;
      const H = stage.offsetHeight;
      const s = capture ? 1 : Math.min(innerWidth / W, innerHeight / H);
      stage.style.transform = `translate(${(innerWidth - W * s) / 2}px,${(innerHeight - H * s) / 2}px) scale(${s})`;
    };
    fit();
    addEventListener('resize', fit);
    window.__duration = duration;
    window.__renderAt = (t) => render(clamp(t, 0, duration));
    const loads = FAMILIES.flatMap(([f, ws]) => ws.map((w) => document.fonts.load(`${w} 40px '${f}'`)));
    Promise.all(loads)
      .catch(() => {})
      .then(() => {
        render(0);
        window.__ready = true;
        if (capture) return;
        const t0 = performance.now();
        const tick = (now) => {
          render(Math.min(duration, ((now - t0) / 1000) % (duration + hold)));
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
  }

  /** Pitch in Hz of step i of a C major pentatonic scale that starts at middle C. */
  const penta = (i) => 261.63 * Math.pow(2, (Math.floor(i / 5) * 12 + [0, 2, 4, 7, 9][((i % 5) + 5) % 5]) / 12);

  // Retiming. anchors is a list of [time in the finished clip, time in the original clip],
  // both rising. Returns { src(t), out(t) } to convert either way. The curve between anchors
  // is a monotone cubic, so the speed changes smoothly and time never runs backwards.
  const warp = (anchors) => {
    const x = anchors.map((a) => a[0]);
    const y = anchors.map((a) => a[1]);
    const n = x.length;
    const d = [];
    for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
    const m = [d[0]];
    for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
    m.push(d[n - 2]);
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) m[i] = m[i + 1] = 0;
      else {
        const a = m[i] / d[i];
        const b = m[i + 1] / d[i];
        const r = Math.hypot(a, b);
        if (r > 3) {
          m[i] = (3 * a * d[i]) / r;
          m[i + 1] = (3 * b * d[i]) / r;
        }
      }
    }
    const src = (t) => {
      if (t <= x[0]) return y[0];
      if (t >= x[n - 1]) return y[n - 1];
      let i = 0;
      while (t > x[i + 1]) i++;
      const w = x[i + 1] - x[i];
      const u = (t - x[i]) / w;
      const u2 = u * u;
      const u3 = u2 * u;
      return (
        (2 * u3 - 3 * u2 + 1) * y[i] +
        (u3 - 2 * u2 + u) * w * m[i] +
        (-2 * u3 + 3 * u2) * y[i + 1] +
        (u3 - u2) * w * m[i + 1]
      );
    };
    const out = (s) => {
      let lo = x[0];
      let hi = x[n - 1];
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        if (src(mid) < s) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    };
    return { src, out, duration: x[n - 1] };
  };

  window.PW = { penta, clamp, lerp, E, p, win, rng, warp, FONTS, PALETTE_NAMES, look, h, svg, put, logo, run };
})();
