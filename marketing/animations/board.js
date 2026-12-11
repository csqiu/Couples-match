// Plays a storyboard: a list of scenes from scenes/, one after another, on a shared cast
// (scenes/world.js). See SPEC.md for the storyboard format.
//
// A scene is registered with PW.scene(name, (world, params, ctx) => scene). ctx has the
// stage and `start`, the scene's start in clip time before retiming. The scene returns:
//   length          seconds it takes at its natural pace
//   moments         named local times a storyboard can pin, e.g. { total: 4.2 }
//   title           { n, word, sub } shown at the top while the scene plays, or null
//   render(lt)      draws the scene's own elements at local time lt. It is called for every
//                   frame, also before the scene starts (lt < 0) and after it ends, so a
//                   scene fades its own things in and out.
//   token(K, lt, st, t) optional: moves pair K by changing st { x, y, s, g, o, front, form }
//                   (centre, size, gap between the circles, opacity). Scenes are applied
//                   in storyboard order, each starting from where the last one left the pair.
//   ready()         optional: called once, after every scene on the storyboard is built
//   prepare()       optional: called before each frame, to measure things once fonts load
//   cast            true if the scene shows the pairs (used when there is no grid scene)
//   frame           [top, bottom] of what the scene draws, in tall-layout pixels. The square
//                   and wide shapes point a camera at it (see SHAPES below).
//   sounds(cue)     optional: cue(localTime, voice, freq, volume, more) for each sound
(() => {
  const { h, look, put, p, clamp, lerp, win } = PW;
  const factories = {};
  // Scenes are drawn for the tall shape, 1080 x 1920. The other shapes keep that drawing
  // and move a camera over it: each scene says which band it uses (frame), and the camera
  // fits that band into `titled` or, for a scene without a title, `plain` ([x, y, w, h]).
  // The title moves out of the drawing: above it when square, to the left when wide.
  const SHAPES = {
    tall: { W: 1080, H: 1920, title: { x: 0, w: 1080, y: 150, scale: 1, capX: 70, capW: 940, capY: 330, capSize: 46 } },
    // Tall, for Instagram and other apps that crop a 9:16 video: the whole drawing is
    // shrunk into the middle 4:5 of the frame and away from the sides, so a feed preview
    // (which cuts the top and bottom) and a tall phone (which cuts the sides) lose nothing.
    reel: {
      W: 1080,
      H: 1920,
      title: { x: 0, w: 1080, y: 276, scale: 0.86, capX: 136, capW: 808, capY: 440, capSize: 40 },
      titled: [0, 0, 1080, 1920],
      plain: [0, 0, 1080, 1920],
      fixed: { s: 0.86, tx: 75.6, ty: 156 },
    },
    square: {
      W: 1080,
      H: 1080,
      title: { x: 0, w: 1080, y: 12, scale: 0.62, capX: 70, capW: 940, capY: 132, capSize: 30 },
      titled: [20, 196, 1040, 868],
      plain: [20, 20, 1040, 1040],
      max: 1.25,
    },
    wide: {
      W: 1920,
      H: 1080,
      title: { x: 30, w: 830, y: 190, scale: 0.9, capX: 95, capW: 700, capY: 365, capSize: 44 },
      // The waiting pairs sit under the title, left of the drawing (so x is negative).
      pool: { x: -905, y: 970, cols: 16 },
      titled: [880, 30, 1000, 1020],
      plain: [60, 30, 1800, 1020],
      max: 1.5,
    },
  };
  PW.SHAPES = SHAPES;
  PW.scene = (name, factory) => (factories[name] = factory);

  PW.board = (board) => {
    const frame = document.getElementById('stage');
    const style = board.look || {};
    look(frame, style.font || 'tech', style.palette || 'sageplum', !!style.dark);
    frame.classList.add('wash');
    const shapeName = new URLSearchParams(location.search).get('shape') || board.shape || 'tall';
    const shape = SHAPES[shapeName];
    if (!shape) throw new Error(`There is no shape called "${shapeName}". Use tall, reel, square or wide.`);
    frame.style.width = `${shape.W}px`;
    frame.style.height = `${shape.H}px`;
    // Scenes draw on `stage`. When tall that is the frame itself; otherwise it is a
    // tall-sized sheet inside the frame that the camera moves.
    let stage = frame;
    if (shape.titled) {
      stage = h('div.abs', { style: 'width:1080px;height:1920px;transform-origin:0 0' });
      frame.append(stage);
    }
    const world = PW.world(board, stage, shape);
    board.scenes.forEach((S) => (world.has[S.scene] = true));

    // Build the scenes in order; each starts where the one before it ends.
    let at = 0;
    const scenes = board.scenes.map((params, index) => {
      const factory = factories[params.scene];
      if (!factory) throw new Error(`Storyboard scene ${index + 1}: there is no scene called "${params.scene}".`);
      const scene = factory(world, params, { stage, start: at, index });
      scene.start = at;
      scene.params = params;
      at += scene.length;
      return scene;
    });
    const total = at;
    scenes.forEach((S) => S.ready && S.ready());

    // Titles: scenes in a row that share a title keep it on screen without a blink.
    const titles = [];
    scenes.forEach((S) => {
      // A storyboard can change a scene's title, or drop it with "title": null.
      if (S.params.title === null || !(S.title || S.params.title)) return;
      const T = { ...S.title, ...S.params.title };
      const last = titles[titles.length - 1];
      if (last && last.word === T.word && last.b === S.start) return (last.b = S.start + S.length);
      const head = h(
        'div.abs',
        {
          style: `left:0;width:${shape.title.w}px;display:flex;justify-content:center;align-items:center;gap:28px;white-space:nowrap`,
        },
        [
          // A title can go without a step number.
          T.n == null
            ? null
            : h('span.mono', {
                text: T.n,
                style:
                  'width:92px;height:92px;border-radius:50%;background:var(--action);color:var(--action-fg);font-size:50px;font-weight:600;display:flex;align-items:center;justify-content:center',
              }),
          h('span.display', { text: T.word, style: 'font-size:112px;font-weight:700' }),
        ],
      );
      const tl = shape.title;
      const cap = h('div.caption.muted', {
        text: T.sub || '',
        style: `left:${tl.capX}px;right:auto;width:${tl.capW}px;top:${tl.capY}px;font-size:${tl.capSize}px;font-weight:500`,
      });
      frame.append(head, cap);
      titles.push({ word: T.word, head, cap, a: S.start, b: S.start + S.length });
    });

    // Retiming: where the storyboard says a scene or a moment should happen.
    const anchors = [];
    scenes.forEach((S, i) => {
      if (typeof S.params.at === 'number' || i === 0) anchors.push([S.params.at || 0, S.start]);
      for (const name in S.params.pins || {}) {
        // A pin written as words has no time until make.mjs fits the storyboard to a voice.
        if (typeof S.params.pins[name] !== 'number') continue;
        if (!(name in (S.moments || {})))
          throw new Error(`Storyboard scene ${i + 1} (${S.params.scene}) has no moment called "${name}".`);
        anchors.push([S.params.pins[name], S.start + S.moments[name]]);
      }
    });
    const timed = anchors.length > 1 || typeof board.ends === 'number';
    if (timed) {
      const [lastOut, lastSrc] = anchors[anchors.length - 1];
      if (lastSrc < total)
        anchors.push([typeof board.ends === 'number' ? board.ends : lastOut + total - lastSrc, total]);
      anchors.forEach(([out, src], i) => {
        if (i && (out <= anchors[i - 1][0] || src <= anchors[i - 1][1]))
          throw new Error(`Storyboard times must keep rising: ${out} s comes after ${anchors[i - 1][0]} s.`);
      });
    }
    const warp = timed ? PW.warp(anchors) : null;

    // The camera, for square and wide: where each scene's band sits in the frame.
    const views = scenes.map((S) => {
      if (shape.fixed) return shape.fixed;
      const titled = !(S.params.title === null || !(S.params.title || S.title));
      const [x, y, w, hgt] = titled ? shape.titled || [] : shape.plain || [];
      const [a, b] = S.frame || [430, 1890];
      const s = Math.min(hgt / (b - a), w / 1080, shape.max);
      return { s, tx: x + w / 2 - 540 * s, ty: y + hgt / 2 - ((a + b) / 2) * s };
    });
    const camera = (t) => {
      let v = views[0];
      scenes.forEach((S, i) => {
        if (!i) return;
        const u = p(t, S.start - 0.35, 0.8, PW.E.inOut);
        const to = views[i];
        v = { s: lerp(v.s, to.s, u), tx: lerp(v.tx, to.tx, u), ty: lerp(v.ty, to.ty, u) };
      });
      stage.style.transform = `translate(${v.tx.toFixed(2)}px,${v.ty.toFixed(2)}px) scale(${v.s.toFixed(4)})`;
    };

    // For make.mjs: when each scene plays, before and after retiming.
    window.__timeline = scenes.map((S) => ({
      scene: S.params.scene,
      title: S.params.title === null ? '' : ({ ...S.title, ...S.params.title }.word ?? ''),
      length: S.length,
      at: warp ? warp.out(S.start) : S.start,
      until: warp ? warp.out(S.start + S.length) : S.start + S.length,
    }));

    const sounds = [];
    scenes.forEach((S) => {
      if (S.sounds) S.sounds((t, s, f, v, more = {}) => sounds.push({ t: S.start + t, s, f, v, ...more }));
    });
    // Sounds move to their new times; they are never sped up or slowed down themselves.
    window.__sounds = sounds.map((c) => ({ ...c, t: warp ? warp.out(c.t) : c.t }));

    const usesTokens = !!world.tokens[0].a;
    const firstCast = scenes.find((S) => S.cast);
    PW.run({
      duration: board.duration || (warp ? warp.duration : total),
      render(time) {
        const t = warp ? warp.src(time) : time;
        scenes.forEach((S) => S.prepare && S.prepare());
        if (shape.titled) camera(t);
        titles.forEach((T) => {
          const o = win(t, T.a + 0.15, T.b + 0.05, 0.3);
          put(T.head, shape.title.x, shape.title.y + lerp(30, 0, clamp((t - T.a - 0.15) / 0.3)), o, shape.title.scale);
          T.cap.style.opacity = o.toFixed(3);
        });
        if (usesTokens)
          world.tokens.forEach((K) => {
            const st = { x: K.gx, y: K.gy, s: 34, g: 0.5, o: 1, front: false, form: 1 };
            // Without a grid scene the pairs fade in where they wait, when the first scene
            // that shows them starts.
            if (!world.grid) {
              const pool = world.poolAt(K.k, t);
              Object.assign(st, { x: pool.x, y: pool.y, s: 30, o: firstCast ? p(t, firstCast.start, 0.4) : 0 });
            }
            scenes.forEach((S) => S.token && S.token(K, t - S.start, st, t));
            const { x, y, s, g, form } = st;
            // Before a pair forms, its circles are on their way from the two grid headers.
            const ax = lerp(134, x - (g * s) / 2, form);
            const ay = lerp(K.gy, y, form);
            const bx = lerp(K.gx, x + (g * s) / 2, form);
            const by = lerp(world.GY - 88, y, form);
            const z = st.front ? 4 : 2;
            K.a.style.zIndex = z;
            K.b.style.zIndex = z;
            put(K.a, ax, ay, clamp(form * 4) * st.o, (s / 100) * lerp(0.5, 1, form));
            put(K.b, bx, by, clamp(form * 4) * st.o, (s / 100) * lerp(0.5, 1, form));
          });
        scenes.forEach((S) => S.render(t - S.start, t));
      },
    });
  };

  // board.html: the storyboard comes from render.mjs (window.BOARD) or from ?board=name.
  PW.loadBoard = () => {
    if (window.BOARD) return PW.board(window.BOARD);
    const name = new URLSearchParams(location.search).get('board');
    const fail = (text) => (document.getElementById('stage').textContent = text);
    if (!name) return fail('Add ?board=name to the address to play boards/name.json.');
    fetch(`boards/${name}.json`)
      .then((r) => r.json())
      .then(PW.board)
      .catch((e) => fail(`Could not play boards/${name}.json: ${e.message}`));
  };
})();
