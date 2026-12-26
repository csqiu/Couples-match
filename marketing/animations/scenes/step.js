// Scene "step": one stop on a timeline, as a full-screen card in its own look (a warm-up
// font and colour scheme). A date, a headline, a line or two on what to do, and a rail of
// dots showing where this stop sits. The logo's two circles sit on top and close up as
// the timeline goes on. Each card slides in over the one before.
// Parameters: date, word (the headline), lines ([...]), look ([font, colour scheme, dark?]),
// n and of (this stop's number and how many there are), exit (true on the last card: it
// fades out instead of waiting to be covered), length (seconds, default 3).
(() => {
  const { h, put, p, E, lerp, penta, look } = PW;
  const RAIL = [170, 910];

  PW.scene('step', (world, params, { stage }) => {
    const length = params.length ?? 3;
    const N = params.n ?? 1;
    const OF = params.of ?? 7;
    const [font, palette, dark] = params.look ?? ['tech', 'sageplum'];
    const sheet = h('div.abs', {
      style:
        'left:0;top:0;width:1080px;height:1920px;background:var(--bg);color:var(--text);z-index:10;box-shadow:0 0 0 400px var(--bg);font-family:var(--sans), system-ui, sans-serif',
    });
    look(sheet, font, palette, !!dark);
    const circle = (n) =>
      h('i.abs', {
        style: `width:230px;height:230px;margin:-115px 0 0 -115px;border-radius:50%;background:var(--partner-${n});mix-blend-mode:var(--logo-blend)`,
      });
    const a = circle(1);
    const b = circle(2);
    const count = h('div.abs.mono', {
      text: `${N} / ${OF}`,
      style: 'left:0;width:1080px;text-align:center;font-size:34px;font-weight:600;color:var(--muted)',
    });
    const date = h('div.abs', { style: 'left:0;width:1080px;display:flex;justify-content:center' }, [
      h('span.pill.mono', {
        text: params.date ?? '',
        style: 'padding:18px 42px;font-size:46px;background:var(--action);color:var(--action-fg)',
      }),
    ]);
    const word = h('div.abs.display', {
      text: params.word ?? '',
      style:
        'left:70px;width:940px;text-align:center;font-size:124px;font-weight:700;line-height:1.04;text-wrap:balance',
    });
    const lines = (params.lines ?? []).map((text) =>
      h('div.abs', {
        text,
        style:
          'left:90px;width:900px;text-align:center;font-size:52px;font-weight:500;line-height:1.25;text-wrap:balance',
      }),
    );
    const track = h('div.abs', {
      style: `width:${RAIL[1] - RAIL[0]}px;height:8px;border-radius:4px;background:var(--border)`,
    });
    const done = h('div.abs', {
      style: `width:${RAIL[1] - RAIL[0]}px;height:8px;border-radius:4px;background:var(--partner-2);transform-origin:left center`,
    });
    const X = (i) => lerp(RAIL[0], RAIL[1], OF > 1 ? i / (OF - 1) : 0);
    const dots = Array.from({ length: OF }, (_, i) =>
      h('div.abs', {
        style: `width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;box-sizing:border-box;border:6px solid var(--${i < N ? 'partner-2' : 'border'});background:var(--${i < N - 1 ? 'partner-2' : 'bg'})`,
      }),
    );
    const here = h('div.abs', {
      style:
        'width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;background:var(--partner-1);box-shadow:0 0 0 8px var(--bg)',
    });
    sheet.append(a, b, count, date, word, ...lines, track, done, ...dots, here);
    stage.append(sheet);
    // The circles start far apart and overlap like the logo by the last stop.
    const GAP = (n) => lerp(1.75, 0.5, OF > 1 ? (n - 1) / (OF - 1) : 1);

    return {
      length,
      moments: { word: 0.35 },
      frame: [440, 1560],
      title: null,
      token(K, lt, st) {
        if (lt > 0 && lt < length + 0.6) st.o = 0;
      },
      render(lt) {
        const inn = p(lt, 0, 0.45, E.out);
        const shown = lt < 0 ? 0 : params.exit ? 1 - p(lt, length - 0.05, 0.3) : lt < length + 0.6 ? 1 : 0;
        // Odd cards come up from below, even ones in from the right.
        const dx = N % 2 ? 0 : lerp(1080, 0, inn);
        const dy = N % 2 ? lerp(1920, 0, inn) : 0;
        put(sheet, dx, dy, shown);
        const g = lerp(GAP(Math.max(1, N - 1)), GAP(N), p(lt, 0.3, 0.9, E.inOut)) * 230;
        put(a, 540 - g / 2, 640, 1);
        put(b, 540 + g / 2, 640, 1);
        put(count, 0, 800, p(lt, 0.3, 0.3));
        const u = p(lt, 0.35, 0.45, E.outBack);
        put(date, 0, 880 + lerp(30, 0, p(lt, 0.25, 0.4, E.out)), p(lt, 0.25, 0.3));
        put(word, 0, 1000, p(lt, 0.35, 0.25), lerp(0.86, 1, u));
        let y = 1000 + word.offsetHeight + 44;
        lines.forEach((el, i) => {
          const o = p(lt, 0.7 + i * 0.25, 0.4, E.out);
          put(el, 0, y + lerp(26, 0, o), o);
          y += el.offsetHeight + 14;
        });
        put(track, RAIL[0], 1500 - 4, 1);
        const at = lerp(X(Math.max(0, N - 2)), X(N - 1), p(lt, 0.3, 0.7, E.inOut));
        put(done, RAIL[0], 1500 - 4, 1, 1, 0, 1);
        done.style.transform += ` scaleX(${((at - RAIL[0]) / (RAIL[1] - RAIL[0])).toFixed(4)})`;
        dots.forEach((el, i) => put(el, X(i), 1500, 1));
        put(here, at, 1500, 1);
      },
      sounds(cue) {
        cue(0, 'whoosh', 500, 0.2, { f2: 1400, dur: 0.45 });
        cue(0.4, 'note', penta(N + 2), 0.36, { tau: 0.6 });
        cue(0.45, 'pop', 420 + N * 30, 0.22);
      },
    };
  });
})();
