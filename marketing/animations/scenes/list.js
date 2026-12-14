// Scene "list": the top pairs become the rows of the finished list and the rest step
// back. The gap between a pair's circles shows how far apart the two programs are.
// Parameters: rows (how many to show, default 7), magic (two captions: sparkles float
// across the finished list while they show, one after the other).
(() => {
  const { h, put, p, E, lerp, penta } = PW;
  const ROW = (i) => 548 + i * 150;
  const LIST_GAP = { commutable: 0.5, drivable: 0.85, apart: 1.45 };

  PW.scene('list', (world, params, { stage }) => {
    const { N, PROGRAMS } = world;
    const MAGIC = params.magic ?? null;
    const SPARK = 4.2;
    const MATH = 5.6;
    const length = MAGIC ? 7.6 : 3.6;
    const SHOWN = Math.min(params.rows ?? 7, 7, N * N);
    world.showTokens();
    world.listRows = SHOWN;
    let rows = null;
    const more = h('div.abs.muted', {
      text: `+ ${N * N - SHOWN} more pairs`,
      style: 'left:0;width:1080px;text-align:center;font-size:38px;font-weight:600',
    });
    stage.append(more);
    // Sparkles: each drifts up and twinkles on its own beat.
    const sparks = MAGIC
      ? Array.from({ length: 16 }, (_, i) => {
          const el = h('div.abs', {
            text: '✦',
            style: `z-index:7;font-size:${44 + ((i * 37) % 50)}px;color:var(--action);margin:-30px 0 0 -30px`,
          });
          stage.append(el);
          return { el, x: 90 + ((i * 263) % 900), y: 620 + ((i * 397) % 980), beat: (i * 0.37) % 1 };
        })
      : [];
    const magic = (MAGIC ?? []).map((text) => {
      const el = h('div.abs', { style: 'z-index:8;left:0;width:1080px;display:flex;justify-content:center' }, [
        h('span.display', {
          text,
          style:
            'padding:30px 56px;border-radius:48px;background:var(--bg);box-shadow:var(--shadow-soft);font-size:80px;font-weight:700',
        }),
      ]);
      stage.append(el);
      return el;
    });
    // The rows name the final top pairs, so they are built in ready(), once every answer
    // on the storyboard is known.
    const build = () =>
      Array.from({ length: SHOWN }, (_, i) => {
        const K = world.finalAt(i);
        const el = h(
          'div.abs.glass',
          {
            style:
              'left:70px;width:940px;height:126px;border-radius:40px;display:flex;align-items:center;font-size:42px;font-weight:600',
          },
          [
            h('span.mono', {
              text: i + 1,
              style: 'width:110px;text-align:center;font-size:40px;color:var(--plum-deep)',
            }),
            h('span', {
              style: 'margin-left:228px;flex:1',
              html: `<span class="c1">${PROGRAMS[0][K.r][0]}</span> · <span class="c2">${PROGRAMS[1][K.c][0]}</span>`,
            }),
            h('span.pill', {
              text: world.milesText(K.mi),
              style: `margin-right:28px;padding:10px 24px;font-size:30px;color:var(--band-${K.band});background:color-mix(in srgb, var(--band-${K.band}) 13%, transparent)`,
            }),
          ],
        );
        stage.insertBefore(el, more);
        return el;
      });

    return {
      length,
      cast: true,
      moments: MAGIC ? { rows: 1.2, magic: SPARK, math: MATH } : { rows: 1.2 },
      frame: [520, 1700],
      title: { n: '✓', word: 'Your list', sub: 'Every pair, in your true order.' },
      token(K, lt, st) {
        const rank = world.finalRank()[K.k];
        const toList = p(lt, 0.15 + Math.min(rank, SHOWN) * 0.05, 0.75, E.inOut);
        // With no grid scene before this one there is nowhere to fly in from: just appear.
        if (!world.grid && lt > -0.3) st.o *= rank < SHOWN ? toList : 0;
        if (rank < SHOWN) {
          st.x = lerp(st.x, 272, toList);
          st.y = lerp(st.y, ROW(rank) + 63, toList);
          st.s = lerp(st.s, 70, toList);
          st.g = lerp(st.g, LIST_GAP[K.band], toList);
        } else st.o *= 1 - p(lt, 0.1, 0.5);
      },
      ready() {
        rows = build();
      },
      render(lt) {
        rows.forEach((el, i) => {
          const inn = p(lt, 0.45 + i * 0.07, 0.45, E.out);
          const dim = MAGIC ? lerp(1, 0.3, p(lt, SPARK, 0.5)) : 1;
          put(el, 0, ROW(i) + (1 - inn) * 40, inn * dim * (1 - p(lt, length, 0.4)));
        });
        const out = 1 - p(lt, length - 0.05, 0.3);
        sparks.forEach((S) => {
          const t = Math.max(0, lt - SPARK - S.beat * 0.8);
          const tw = 0.55 + 0.45 * Math.sin((t * 2.2 + S.beat) * Math.PI * 2);
          put(
            S.el,
            S.x + Math.sin(t * 1.3 + S.beat * 6) * 26,
            S.y - t * 70,
            p(lt, SPARK + S.beat * 0.8, 0.4) * tw * out,
            0.7 + 0.5 * tw,
          );
        });
        magic.forEach((el, k) => {
          const T = k ? MATH : SPARK + 0.2;
          const o = p(lt, T, 0.4) * (k ? 1 : 1 - p(lt, MATH - 0.3, 0.3));
          put(el, 0, 980 + lerp(24, 0, p(lt, T, 0.4, E.out)), o * out);
        });
        put(more, 0, 1630, p(lt, 1.1, 0.4) * (1 - p(lt, length, 0.4)));
      },
      // A run up the scale, one note per row.
      sounds(cue) {
        cue(0.1, 'whoosh', 400, 0.22, { f2: 1500, dur: 0.8 });
        for (let i = 0; i < SHOWN; i++) cue(0.5 + i * 0.07, 'note', penta(5 + i), 0.3, { tau: 0.25 });
        cue(1.15, 'pop', 400, 0.16);
        if (MAGIC) {
          for (let i = 0; i < 8; i++) cue(SPARK + i * 0.11, 'note', penta(8 + ((i * 3) % 7)), 0.2, { tau: 0.5 });
          cue(MATH, 'wood', 420, 0.3);
        }
      },
    };
  });
})();
