// Scene "warmup": the theme warm-up on the public /warmup page. Four font samples get
// ranked, four colour schemes get ranked, a this-or-that between two looks is answered,
// then all 16 looks fall into order and the top one fills the screen.
// Parameters: fonts, palettes (ids, in the order they end up ranked), says (the closing line).
(() => {
  const { h, put, p, E, lerp, win, clamp, penta, look, logo, FONTS, PALETTE_NAMES, kit } = PW;
  const CW = 440;
  const CH = 150;
  const CX = [70, 570];
  const CY = (i) => 600 + i * 172;
  const TILE = 200;
  const TX = (c) => 104 + c * 224;
  const TY = (r) => 520 + r * 224;

  PW.scene('warmup', (world, params, { stage }) => {
    const length = 16;
    const FONT = 0.6;
    const COLOUR = 3.6;
    const ASK = 6.8;
    const LOOKS = 10.2;
    const TOP = 13.2;
    const fonts = params.fonts ?? ['bookish', 'tech', 'quirky', 'wide'];
    const palettes = params.palettes ?? ['sunset', 'sageplum', 'scrubs', 'paperpencil'];
    // Where each card starts before it is ranked.
    const MIXED = [2, 0, 3, 1];
    const heads = ['Rank 4 fonts', 'Rank 4 colour schemes'].map((text, side) => {
      const el = h(`div.abs.c${side + 1}`, {
        text,
        style: `width:${CW}px;text-align:center;font-size:36px;font-weight:600`,
      });
      stage.append(el);
      return el;
    });
    const card = (side, i, kids) => {
      const el = h(
        'div.abs',
        {
          style: `width:${CW}px;height:${CH}px;border-radius:36px;background:var(--surface);border:4px solid var(--border);box-sizing:border-box;box-shadow:var(--shadow-soft);color:var(--text)`,
        },
        kids,
      );
      const num = h('div.abs.mono', {
        text: i + 1,
        style: `width:60px;line-height:${CH}px;text-align:center;font-size:40px;font-weight:600;color:var(--plum-deep)`,
      });
      stage.append(el, num);
      return { el, num, side, i };
    };
    const fontCards = fonts.map((id, i) => {
      const C = card(0, i, [
        h('span.display', { text: 'Aa', style: 'position:absolute;left:88px;top:22px;font-size:76px;font-weight:700' }),
        h('span', {
          text: FONTS[id].name.split(' ')[0],
          style: 'position:absolute;left:226px;top:50px;font-size:34px;font-weight:500;font-family:var(--sans)',
        }),
      ]);
      look(C.el, id, 'sageplum');
      return C;
    });
    const paletteCards = palettes.map((id, i) => {
      const C = card(1, i, [
        ...['partner-1', 'partner-2', 'action'].map((v, k) =>
          h('i', {
            style: `position:absolute;left:${92 + k * 62}px;top:44px;width:62px;height:62px;border-radius:50%;background:var(--${v})`,
          }),
        ),
        h('span', {
          text: PALETTE_NAMES[id].split(' ')[0],
          style: 'position:absolute;left:300px;top:52px;font-size:32px;font-weight:600',
        }),
      ]);
      look(C.el, 'tech', id);
      C.el.style.background = 'var(--bg)';
      return C;
    });
    /** A small picture of the app in one look. */
    const tile = (font, palette, size) => {
      const el = h(
        'div.abs',
        {
          style: `width:${size}px;height:${size}px;border-radius:${size * 0.16}px;background:var(--bg);border:${size > 300 ? 5 : 3}px solid var(--border);box-sizing:border-box;box-shadow:var(--shadow-soft);color:var(--text);overflow:hidden`,
        },
        [
          h('span.display', {
            text: 'Aa',
            style: `position:absolute;left:${size * 0.12}px;top:${size * 0.08}px;font-size:${size * 0.36}px;font-weight:700`,
          }),
          ...['partner-1', 'partner-2'].map((v, k) =>
            h('i', {
              style: `position:absolute;left:${size * (0.12 + k * 0.17)}px;top:${size * 0.6}px;width:${size * 0.28}px;height:${size * 0.28}px;border-radius:50%;background:var(--${v});mix-blend-mode:multiply`,
            }),
          ),
          h('i', {
            style: `position:absolute;right:${size * 0.12}px;top:${size * 0.66}px;width:${size * 0.24}px;height:${size * 0.15}px;border-radius:${size * 0.08}px;background:var(--action)`,
          }),
        ],
      );
      look(el, font, palette);
      stage.append(el);
      return el;
    };
    const choices = [
      [fonts[0], palettes[1]],
      [fonts[1], palettes[0]],
    ].map(([f, q]) => tile(f, q, 400));
    const check = h('div.abs', {
      text: '✓',
      style:
        'width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:48px;display:flex;align-items:center;justify-content:center',
    });
    stage.append(check);
    const or = kit.line(stage, 'This or that?', 'font-size:60px;font-weight:700');
    // All 16 looks, in final order: the best font with the best colours comes first.
    const looks = [];
    fonts.forEach((f, a) => palettes.forEach((q, b) => looks.push({ f, q, a, b, score: a + b * 1.3 })));
    looks.sort((x, y) => x.score - y.score);
    looks.forEach((L, i) => {
      L.rank = i;
      L.el = tile(L.f, L.q, TILE);
      L.num = h('div.abs.mono', {
        text: i + 1,
        style:
          'z-index:6;width:52px;height:52px;margin:-14px 0 0 -14px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:28px;font-weight:600;display:flex;align-items:center;justify-content:center',
      });
      stage.append(L.num);
    });
    // The top look as the whole app.
    const full = h(
      'div.abs',
      {
        style:
          'left:0;top:0;width:1080px;height:1920px;background:var(--bg);color:var(--text);z-index:10;box-shadow:0 0 0 400px var(--bg)',
      },
      [
        h(
          'div',
          { style: 'position:absolute;left:0;right:0;top:600px;display:flex;justify-content:center' },
          logo(120),
        ),
        h('div.display', {
          text: params.says ?? 'The app wears your favourite.',
          style:
            'position:absolute;left:90px;right:90px;top:820px;text-align:center;font-size:84px;font-weight:700;line-height:1.12;text-wrap:balance',
        }),
        h('div', {
          text: `${FONTS[fonts[0]].name} · ${PALETTE_NAMES[palettes[0]]}`,
          style:
            'position:absolute;left:0;right:0;top:1130px;text-align:center;font-size:42px;font-weight:500;color:var(--muted);font-family:var(--sans)',
        }),
      ],
    );
    look(full, fonts[0], palettes[0]);
    stage.append(full);
    const sixteen = kit.line(stage, 'All 16 looks, in your order.', 'font-size:54px;font-weight:700');

    return {
      length,
      moments: { fonts: FONT, colours: COLOUR, ask: ASK, looks: LOOKS, top: TOP },
      frame: [440, 1600],
      title: { word: 'The warm-up', sub: 'Two minutes. No account needed.' },
      token(K, lt, st) {
        st.o *= 1 - p(lt, 0, 0.3);
      },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const listsOut = 1 - p(lt, ASK - 0.4, 0.35);
        [fontCards, paletteCards].forEach((cards, side) => {
          const T = side ? COLOUR : FONT;
          put(heads[side], CX[side], 530, p(lt, T - 0.3, 0.4) * listsOut);
          cards.forEach((C, i) => {
            const inn = p(lt, T - 0.3 + MIXED[i] * 0.08, 0.4, E.out);
            const sort = p(lt, T + 0.9 + i * 0.12, 0.6, E.inOut);
            put(
              C.el,
              CX[side] + Math.sin(Math.PI * sort) * (i % 2 ? 22 : -22),
              CY(lerp(MIXED[i], i, sort)),
              inn * listsOut,
            );
            put(C.num, CX[side] + 8, CY(i), p(lt, T + 1.6 + i * 0.08, 0.3) * listsOut);
          });
        });
        const asking = p(lt, ASK, 0.45, E.out) * (1 - p(lt, LOOKS - 0.4, 0.35));
        const picked = p(lt, ASK + 1.9, 0.25);
        choices.forEach((el, i) =>
          put(
            el,
            110 + i * 460,
            700 + lerp(40, 0, p(lt, ASK + i * 0.12, 0.45, E.out)),
            asking * (i ? lerp(1, 0.45, picked) : 1),
            i ? 1 : 1 + picked * 0.04,
          ),
        );
        choices[0].style.borderColor = picked > 0.5 ? 'var(--action)' : 'var(--border)';
        put(check, 110 + 400 - 20, 700 + 20, asking, p(lt, ASK + 1.9, 0.3, E.outBack));
        put(or, 0, 1190, asking);
        const grown = p(lt, TOP, 0.9, E.inOut);
        looks.forEach((L) => {
          // The looks arrive in font-by-colour order, then move to their rank.
          const inn = p(lt, LOOKS + (L.a + L.b) * 0.06, 0.4, E.out);
          const sort = p(lt, LOOKS + 1.2 + L.rank * 0.03, 0.8, E.inOut);
          const x = lerp(TX(L.b), TX(L.rank % 4), sort);
          const y = lerp(TY(L.a), TY(Math.floor(L.rank / 4)), sort);
          const gone = L.rank ? 1 - p(lt, TOP, 0.4) : 1 - p(lt, TOP + 0.6, 0.3);
          L.el.style.zIndex = L.rank ? 1 : 5;
          put(L.el, x, y, clamp(inn * 2) * gone * out, lerp(0.7, 1, inn) * (L.rank ? 1 : 1 + grown * 1.2));
          put(L.num, x, y, p(lt, LOOKS + 2.0 + L.rank * 0.03, 0.3) * (1 - p(lt, TOP, 0.3)) * out);
        });
        put(sixteen, 0, 1450, win(lt, LOOKS + 2.0, TOP, 0.3) * out);
        put(full, 0, 0, p(lt, TOP + 0.45, 0.5) * out);
      },
      // Cards shuffle with wooden knocks, a chime for the answer, a run for the 16 looks.
      sounds(cue) {
        [FONT, COLOUR].forEach((T, side) => {
          cue(T - 0.3, 'whoosh', 500, 0.14, { f2: 1200, dur: 0.5 });
          for (let i = 0; i < 4; i++) cue(T + 1.4 + i * 0.12, 'wood', 420 + i * 90, 0.2, { pan: side ? 0.4 : -0.4 });
        });
        cue(ASK, 'whoosh', 600, 0.16, { f2: 1400, dur: 0.5 });
        cue(ASK + 1.9, 'note', penta(8), 0.42, { tau: 0.7 });
        cue(ASK + 1.95, 'note', penta(10), 0.34, { tau: 0.7 });
        for (let d = 0; d < 7; d++) cue(LOOKS + d * 0.06 + 0.2, 'pop', penta(2 + d), 0.16);
        cue(LOOKS + 1.2, 'whoosh', 1400, 0.16, { f2: 600, dur: 0.8 });
        for (let i = 0; i < 8; i++) cue(LOOKS + 2.0 + i * 0.06, 'tick', 900 + i * 90, 0.14);
        cue(TOP, 'whoosh', 400, 0.24, { f2: 1700, dur: 0.9 });
        [0, 2, 3, 5].forEach((step, k) => cue(TOP + 0.7 + k * 0.045, 'note', penta(step + 3), 0.4, { tau: 1.0 }));
      },
    };
  });
})();
