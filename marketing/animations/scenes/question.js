// Scene "question": further down the couple's list, two lines with a "?" between them:
// which goes higher? At the end the "?" turns into "=" and a line says it does not matter.
// Parameters: notes (a few words under each of the two lines), answer (the closing line).
(() => {
  const { h, put, p, E, lerp, penta, kit } = PW;
  const YA = 700;
  const YB = 1080;

  PW.scene('question', (world, params, { stage }) => {
    const length = 13.6;
    const STUCK = 0.4;
    const ASK = 2.0;
    const FIRST = 2.9;
    const SECOND = 7.0;
    const MATTER = 12.2;
    const names = kit.trio(world);
    const notes = params.notes ?? ['', ''];
    const top = kit.row(stage, names.top, { k: 0.62, num: 1 });
    const more = h('div.abs.muted', { text: '⋮', style: 'left:0;width:1080px;text-align:center;font-size:64px' });
    stage.append(more);
    const rows = [names.a, names.b].map((pair) => kit.row(stage, pair));
    const under = notes.map((text) => kit.line(stage, text, 'font-size:40px;font-weight:500;color:var(--muted)'));
    const mark = h('div.abs.display', {
      style:
        'width:124px;height:124px;margin:-62px 0 0 -62px;border-radius:50%;font-size:84px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow-soft)',
    });
    stage.append(mark);
    const answer = kit.line(stage, params.answer ?? "It doesn't matter.", 'font-size:68px;font-weight:700');

    return {
      length,
      moments: { stuck: STUCK, ask: ASK, first: FIRST, second: SECOND, matter: MATTER },
      frame: [460, 1500],
      title: { word: 'Which first?', sub: 'Further down the list, they get stuck.' },
      render(lt) {
        const out = 1 - p(lt, length, 0.35);
        const inn = p(lt, STUCK - 0.2, 0.45, E.out);
        put(top.el, 540 - top.w / 2, 490, inn * 0.75 * out);
        put(more, 0, 584, p(lt, STUCK + 0.2, 0.4) * 0.8 * out);
        const settled = p(lt, MATTER, 0.4);
        [FIRST, SECOND].forEach((T, i) => {
          const u = p(lt, T, 0.5, E.out);
          put(rows[i].el, 70 + (1 - u) * (i ? 60 : -60), i ? YB : YA, u * out);
          put(under[i], 0, (i ? YB : YA) + 164, p(lt, T + 0.9, 0.4) * lerp(1, 0.6, settled) * out);
        });
        const asked = p(lt, ASK, 0.45, E.outBack);
        const flip = p(lt, MATTER, 0.3);
        mark.textContent = flip > 0.5 ? '=' : '?';
        mark.style.background = flip > 0.5 ? 'var(--action)' : 'var(--glass-strong)';
        mark.style.color = flip > 0.5 ? 'var(--action-fg)' : 'var(--plum-deep)';
        // The mark wobbles while the question is open, and turns over when it is settled.
        const wobble = Math.sin(lt * 2.2) * 6 * (1 - settled);
        put(mark, 540, 990, asked * out, lerp(0.5, 1, asked) * (1 - Math.sin(flip * Math.PI) * 0.5), wobble);
        const u = p(lt, MATTER + 0.15, 0.45, E.out);
        put(answer, 0, 1370 + lerp(24, 0, u), u * out);
      },
      // The two lines slide in, the question pops, and the answer lands with a chime.
      sounds(cue) {
        cue(STUCK, 'tick', 700, 0.18);
        cue(ASK, 'pop', penta(6), 0.26);
        [FIRST, SECOND].forEach((T, i) => {
          cue(T, 'whoosh', 800, 0.12, { f2: 500, dur: 0.45, pan: i ? 0.3 : -0.3 });
          cue(T + 0.4, 'wood', 380 + i * 40, 0.26);
        });
        cue(MATTER, 'note', penta(5), 0.4, { tau: 0.7 });
        cue(MATTER + 0.1, 'note', penta(9), 0.36, { tau: 0.9 });
      },
    };
  });
})();
