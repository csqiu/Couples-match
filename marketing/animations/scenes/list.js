// Scene "list": the top pairs become the rows of the finished list and the rest step
// back. The gap between a pair's circles shows how far apart the two programs are.
// Parameters: rows (how many to show, default 7).
(() => {
  const { h, put, p, E, lerp, penta } = PW;
  const ROW = (i) => 548 + i * 150;
  const LIST_GAP = { commutable: 0.5, drivable: 0.85, apart: 1.45 };

  PW.scene('list', (world, params, { stage }) => {
    const { N, PROGRAMS } = world;
    const length = 3.6;
    const SHOWN = Math.min(params.rows ?? 7, 7, N * N);
    world.showTokens();
    world.listRows = SHOWN;
    let rows = null;
    const more = h('div.abs.muted', {
      text: `+ ${N * N - SHOWN} more pairs`,
      style: 'left:0;width:1080px;text-align:center;font-size:38px;font-weight:600',
    });
    stage.append(more);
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
      moments: { rows: 1.2 },
      frame: [520, 1700],
      title: { n: '✓', word: 'Your list', sub: 'Every pair, in your true order.' },
      token(K, lt, st) {
        const rank = world.finalRank()[K.k];
        const toList = p(lt, 0.15 + Math.min(rank, SHOWN) * 0.05, 0.75, E.inOut);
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
          put(el, 0, ROW(i) + (1 - inn) * 40, inn * (1 - p(lt, length, 0.4)));
        });
        put(more, 0, 1630, p(lt, 1.1, 0.4) * (1 - p(lt, length, 0.4)));
      },
      // A run up the scale, one note per row.
      sounds(cue) {
        cue(0.1, 'whoosh', 400, 0.22, { f2: 1500, dur: 0.8 });
        for (let i = 0; i < SHOWN; i++) cue(0.5 + i * 0.07, 'note', penta(5 + i), 0.3, { tau: 0.25 });
        cue(1.15, 'pop', 400, 0.16);
      },
    };
  });
})();
