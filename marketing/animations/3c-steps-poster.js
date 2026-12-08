// Steps 3C: poster-style cuts in dark mode. Big type and flat blocks: ranked bars, a
// grid of pairs, "this" against "that", a loop that straightens out, then the logo.
(() => {
  const { h, svg, look, logo, put, p, E, clamp, lerp } = PW;
  const stage = document.getElementById('stage');
  look(stage, 'tech', 'sageplum', true);
  const T = [0, 3.4, 6.8, 10.4, 13.2];
  const INK = '#141612';

  const scenes = [];
  const scene = (word, sub, build) => {
    const i = scenes.length;
    const root = h('div.fill.look', {}, [
      h('div.mono', {
        text: `0${i + 1}`,
        style: 'position:absolute;left:70px;top:120px;font-size:52px;font-weight:600;color:var(--muted)',
      }),
      h('div.display', {
        text: word,
        style: `position:absolute;left:64px;top:180px;font-size:${word.length > 8 ? 118 : 170}px;font-weight:700;line-height:1;white-space:nowrap`,
      }),
      h('div.caption.muted', {
        text: sub,
        style: 'top:400px;left:70px;right:70px;text-align:left;font-size:46px;font-weight:500',
      }),
    ]);
    stage.append(root);
    scenes.push({ root, render: build(root) });
  };

  // 01 Rank: bars slide in from each side, then one swap per list.
  scene('Rank', 'Each of you ranks your own programs.', (root) => {
    const lists = [
      ['UCSF', 'Duke', 'Penn', 'Emory'],
      ['UNC', 'JHU', 'UW', 'BWH'],
    ];
    const SWAP = [
      [1, 2],
      [2, 3],
    ];
    const bars = lists.map((list, side) =>
      list.map((name, i) => {
        const num = h('span.mono', { style: 'font-size:54px;font-weight:600;width:70px' });
        const el = h(
          'div.abs',
          {
            style: `height:150px;border-radius:30px;background:var(--partner-${side + 1});color:${INK};display:flex;align-items:center;padding:0 30px;font-size:50px;font-weight:600;overflow:hidden;white-space:nowrap`,
          },
          [num, h('span', { text: name })],
        );
        root.append(el);
        return { el, num, i, side };
      }),
    );
    const heads = ['You', 'Your partner'].map((text) => {
      const el = h('div.abs.mono.muted', {
        text,
        style: 'font-size:36px;letter-spacing:.08em;text-transform:uppercase',
      });
      root.append(el);
      return el;
    });
    return (t) => {
      bars.forEach((list, side) =>
        list.forEach((Bar) => {
          const inn = p(t, 0.25 + Bar.i * 0.09 + side * 0.15, 0.55, E.outQuint);
          const [a, b] = SWAP[side];
          const u = p(t, 1.5 + side * 0.5, 0.6, E.inOut);
          const slot = Bar.i === a ? lerp(a, b, u) : Bar.i === b ? lerp(b, a, u) : Bar.i;
          const up = Bar.i === b ? Math.sin(u * Math.PI) : 0;
          const w = 460 - slot * 52;
          Bar.el.style.width = `${w.toFixed(1)}px`;
          Bar.num.textContent = Math.round(slot) + 1;
          Bar.el.style.zIndex = up > 0.02 ? 3 : 1;
          const x = side ? 1010 - w : 70;
          put(Bar.el, x + (side ? 1 : -1) * (1 - inn) * 640, 700 + slot * 180, 1, 1 + up * 0.07);
        }),
      );
      heads.forEach((el, side) => {
        el.style.width = '460px';
        el.style.textAlign = side ? 'right' : 'left';
        put(el, side ? 550 : 70, 630, p(t, 0.3, 0.4));
      });
    };
  });

  // 02 Pair up: a grid of marks, one per pair, and a count.
  scene('Pair up', 'Every program, paired with every program.', (root) => {
    const N = 5;
    const CELL = 172;
    const G = 16;
    const X0 = (1080 - (N * CELL + (N - 1) * G)) / 2;
    const Y0 = 560;
    const cells = [];
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const el = h(
          'div.abs',
          {
            style: `width:${CELL}px;height:${CELL}px;border-radius:36px;background:var(--surface);border:2px solid var(--border);display:flex;align-items:center;justify-content:center`,
          },
          logo(66, ''),
        );
        root.append(el);
        cells.push({ el, r, c });
      }
    const num = h('div.abs.display', { style: 'left:70px;font-size:250px;font-weight:700;line-height:1' });
    const word = h('div.abs.display.muted', { text: 'pairs', style: 'font-size:90px;font-weight:600' });
    root.append(num, word);
    return (t) => {
      let n = 0;
      cells.forEach((C) => {
        const at = 0.45 + (C.r + C.c) * 0.13 + ((C.r * 3 + C.c) % 3) * 0.03;
        const inn = p(t, at, 0.4, E.outBack);
        if (t >= at) n++;
        const pulse = Math.exp(-Math.abs(t - 2.5 - (C.r + C.c) * 0.05) * 9) * 0.09;
        put(C.el, X0 + C.c * (CELL + G), Y0 + C.r * (CELL + G), clamp(inn * 3), 1 + pulse, 0, inn * (1 + pulse));
      });
      num.textContent = n;
      put(num, 0, 1545, p(t, 0.4, 0.3));
      put(word, n > 9 ? 400 : 250, 1680, p(t, 0.4, 0.3));
    };
  });

  // 03 This or that: two panels, the pick pushes the other off the screen.
  scene('This or that', 'Fast questions. It learns your trade-offs.', (root) => {
    const R = [
      [
        ['UCSF + JHU', 'Your #1 · their #2', '2,450 mi apart', 2.0],
        ['Duke + UNC', 'Your #2 · their #1', '11 mi apart', 0.5],
        1,
      ],
      [
        ['Penn + UW', 'Your #3 · their #3', '2,380 mi apart', 2.0],
        ['Emory + JHU', 'Your #4 · their #2', '580 mi apart', 1.3],
        1,
      ],
      [
        ['Duke + JHU', 'Your #2 · their #2', '260 mi apart', 1.1],
        ['Emory + BWH', 'Your #4 · their #4', '940 mi apart', 1.7],
        0,
      ],
    ];
    const TOP = 540;
    const BOT = 1860;
    const MID = (TOP + BOT) / 2;
    const panel = (i, [name, sub, dist, gap]) => {
      const light = i === 0;
      const fg = light ? INK : 'var(--text)';
      const a = h('i', { style: 'position:absolute;width:120px;height:120px;border-radius:50%;background:#5f7d5a' });
      const b = h('i', {
        style: `position:absolute;width:120px;height:120px;border-radius:50%;background:#8a62a0;mix-blend-mode:${light ? 'multiply' : 'screen'};left:${gap * 120}px`,
      });
      const inner = h(
        'div',
        { style: `position:absolute;left:70px;right:70px;top:50%;height:440px;margin-top:-220px;color:${fg}` },
        [
          h('div.mono', {
            text: i ? 'That' : 'This',
            style: 'font-size:40px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;opacity:.65',
          }),
          h('div.display', {
            text: name,
            style: 'font-size:112px;font-weight:700;line-height:1.05;margin-top:14px;white-space:nowrap',
          }),
          h('div', { text: `${sub} · ${dist}`, style: 'font-size:38px;margin-top:16px;opacity:.75' }),
          h('div', { style: 'position:relative;height:120px;margin-top:36px;isolation:isolate' }, [a, b]),
        ],
      );
      const check = h('div', {
        text: '✓',
        style: `position:absolute;right:70px;bottom:60px;width:130px;height:130px;border-radius:50%;background:${light ? INK : 'var(--action)'};color:${light ? '#dfe6d4' : INK};font-size:80px;display:flex;align-items:center;justify-content:center`,
      });
      const el = h(
        'div.abs',
        { style: `left:0;width:1080px;overflow:hidden;background:${light ? '#dfe6d4' : 'var(--surface-2)'}` },
        [inner, check],
      );
      return { el, inner, check };
    };
    const rounds = R.map(([a, b, pick]) => {
      const panels = [panel(0, a), panel(1, b)];
      panels.forEach((P) => root.append(P.el));
      return { panels, pick };
    });
    const LEN = 1.12;
    return (t) => {
      const k = clamp(Math.floor((t - 0.25) / LEN), 0, 2);
      const lt = t - 0.25 - k * LEN;
      rounds.forEach((Rd, i) => {
        // The last round stays put underneath while the next one slides in over it.
        const under = i === k - 1 && lt < 0.35;
        const on = i === k || under;
        Rd.panels.forEach((P) => {
          P.el.style.display = on ? 'block' : 'none';
          P.el.style.zIndex = under ? 1 : 2;
        });
        if (!on) return;
        const inn = under ? 1 : p(lt, 0, 0.3, E.outQuint);
        const win_ = under ? 1 : p(lt, 0.55, 0.3, E.inOut);
        const split = lerp(MID, Rd.pick ? TOP : BOT, win_);
        const [A, B] = Rd.panels;
        A.el.style.height = `${Math.max(0, split - TOP).toFixed(1)}px`;
        put(A.el, (1 - inn) * -1080, TOP, 1);
        B.el.style.height = `${Math.max(0, BOT - split).toFixed(1)}px`;
        put(B.el, (1 - inn) * 1080, split, 1);
        Rd.panels.forEach((P, j) => {
          const mine = j === Rd.pick;
          P.check.style.transform = `scale(${(mine ? (under ? 1 : p(lt, 0.6, 0.3, E.outBack)) : 0).toFixed(3)})`;
          P.inner.style.opacity = mine ? 1 : (1 - win_).toFixed(3);
        });
      });
    };
  });

  // 04 Untangle: three answers chase each other round a ring, then fall into line.
  scene('Untangle', 'Answers that go in a circle? It catches them.', (root) => {
    const CX = 540;
    const CY = 1060;
    const RAD = 300;
    const art = svg('svg', { width: 1080, height: 1920, style: 'position:absolute;left:0;top:0' });
    art.innerHTML =
      '<defs><marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>';
    const arcs = [0, 1, 2].map(() => {
      const el = svg('path', { fill: 'none', 'stroke-width': 14, 'stroke-linecap': 'round', 'marker-end': 'url(#ah)' });
      art.append(el);
      return el;
    });
    const downs = [0, 1].map(() => {
      const el = svg('path', {
        fill: 'none',
        stroke: '#9cc095',
        'stroke-width': 14,
        'stroke-linecap': 'round',
        'marker-end': 'url(#ah)',
      });
      art.append(el);
      return el;
    });
    root.append(art);
    const nodes = ['A', 'B', 'C'].map((text) => {
      const el = h('div.abs.display', {
        text,
        style:
          'width:170px;height:170px;margin:-85px 0 0 -85px;border-radius:50%;background:var(--surface);border:8px solid;display:flex;align-items:center;justify-content:center;font-size:84px;font-weight:700',
      });
      root.append(el);
      return el;
    });
    const msg = h('div.abs.mono', { style: 'left:0;width:1080px;text-align:center;font-size:76px;font-weight:600' });
    root.append(msg);
    const pt = (deg, r = RAD) => ({
      x: CX + Math.cos((deg * Math.PI) / 180) * r,
      y: CY + Math.sin((deg * Math.PI) / 180) * r,
    });
    return (t) => {
      const FIX = 1.55;
      // The ring spins, slowing to a stop with A at the top.
      const spin = -90 - 250 * (1 - p(t, 0.2, FIX - 0.2, E.out));
      const line = p(t, FIX, 0.55, E.inOut);
      const ok = t > FIX;
      const color = ok ? '#9cc095' : '#e4b46a';
      nodes.forEach((el, i) => {
        const a = pt(spin + i * 120);
        const inn = p(t, 0.15 + i * 0.1, 0.4, E.outBack);
        put(
          el,
          lerp(a.x, CX, line),
          lerp(a.y, CY - 330 + i * 330, line),
          clamp(inn * 3),
          inn * (1 + (ok ? Math.exp(-(t - FIX) * 7) * 0.12 : 0)),
        );
        el.style.borderColor = color;
        el.style.color = color;
      });
      arcs.forEach((el, i) => {
        const a0 = spin + i * 120 + 22;
        const a1 = spin + (i + 1) * 120 - 24;
        const s = pt(a0);
        const e = pt(lerp(a0, a1, p(t, 0.45 + i * 0.15, 0.35, E.out)));
        el.setAttribute(
          'd',
          `M${s.x.toFixed(1)} ${s.y.toFixed(1)}A${RAD} ${RAD} 0 0 1 ${e.x.toFixed(1)} ${e.y.toFixed(1)}`,
        );
        el.setAttribute('stroke', '#e4b46a');
        el.style.opacity = (t > 0.45 + i * 0.15 ? 1 - p(t, FIX - 0.05, 0.2) : 0).toFixed(3);
      });
      downs.forEach((el, i) => {
        const y = CY - 330 + i * 330;
        const d = p(t, FIX + 0.45 + i * 0.12, 0.3, E.out);
        el.setAttribute('d', `M${CX} ${y + 112}L${CX} ${(y + 112 + 94 * d).toFixed(1)}`);
        el.style.opacity = d > 0 ? 1 : 0;
      });
      msg.textContent = ok ? 'A › B › C  ✓' : 'A › B › C › A ?';
      msg.style.color = color;
      put(msg, 0, 1610, p(t, 0.7, 0.3), 1 + (ok ? Math.exp(-(t - FIX) * 7) * 0.08 : 0));
    };
  });

  // The logo, in the default (light) look.
  const final = h('div.fill.look');
  look(final, 'tech', 'sageplum');
  const big = logo(130);
  const tag = h('div.display', {
    text: 'The smart way to couples match.',
    style: 'position:absolute;left:0;right:0;top:1030px;text-align:center;font-size:54px;font-weight:600',
  });
  const url = h('div.mono.muted', {
    text: 'getpairwise.app',
    style: 'position:absolute;left:0;right:0;top:1700px;text-align:center;font-size:34px',
  });
  final.append(
    h('i.blob', { style: 'width:1000px;height:1000px;left:-380px;top:-160px;background:var(--blob-1)' }),
    h('i.blob', { style: 'width:1000px;height:1000px;right:-380px;bottom:-160px;background:var(--blob-2)' }),
    h('div', { style: 'position:absolute;left:0;right:0;top:800px;display:flex;justify-content:center' }, big),
    tag,
    url,
  );
  stage.append(final);

  PW.run({
    duration: 15,
    render(t) {
      let cur = 0;
      for (let i = 0; i < 4; i++) if (t >= T[i]) cur = i;
      scenes.forEach((S, i) => {
        // Each scene pushes the last one up and off.
        const inn = i === 0 ? 1 : p(t, T[i], 0.45, E.inOut);
        const out = p(t, T[i + 1], 0.45, E.inOut);
        const on = inn > 0 && out < 1;
        S.root.style.display = on ? 'block' : 'none';
        if (on) S.root.style.transform = `translateY(${((1 - inn) * 1920 - (i < 3 ? out * 1920 : 0)).toFixed(1)}px)`;
      });
      scenes[cur].render(t - T[cur]);
      const g = p(t, T[4], 0.7, E.inOut);
      final.style.display = g > 0 ? 'block' : 'none';
      final.style.clipPath = g >= 1 ? 'none' : `circle(${(g * 1300).toFixed(1)}px at 540px 1060px)`;
      big.meet(1 - p(t, T[4] + 0.3, 0.9, E.inOut));
      const tagIn = p(t, T[4] + 0.8, 0.5, E.out);
      tag.style.opacity = tagIn.toFixed(3);
      tag.style.transform = `translateY(${lerp(30, 0, tagIn).toFixed(1)}px)`;
      url.style.opacity = p(t, T[4] + 1.0, 0.5).toFixed(3);
    },
  });
})();
