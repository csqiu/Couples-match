// The shared cast of a storyboard clip: the two program lists and one token (the
// two-circle mark) for every pair. Scenes move this cast around; none of them owns it, so
// a pair can travel from the grid to the list to the logo across scene boundaries.
(() => {
  const { h, p, E, lerp } = PW;

  // Programs, in each partner's final rank order, with rough coordinates so the
  // distances between them are believable.
  const DEFAULT_PROGRAMS = [
    [
      ['UCSF', 37.76, -122.46],
      ['Penn', 39.95, -75.19],
      ['Duke', 36.0, -78.94],
      ['Emory', 33.79, -84.32],
      ['Stanford', 37.43, -122.17],
      ['Michigan', 42.28, -83.73],
      ['UCLA', 34.07, -118.44],
      ['Yale', 41.3, -72.93],
      ['Mayo', 44.02, -92.47],
      ['NYU', 40.74, -73.97],
      ['Utah', 40.77, -111.84],
      ['Iowa', 41.66, -91.55],
    ],
    [
      ['UNC', 35.9, -79.05],
      ['JHU', 39.3, -76.59],
      ['BWH', 42.34, -71.11],
      ['UW', 47.65, -122.31],
      ['Columbia', 40.84, -73.94],
      ['Vanderbilt', 36.14, -86.8],
      ['Cornell', 40.76, -73.95],
      ['Baylor', 29.71, -95.4],
      ['OHSU', 45.5, -122.69],
      ['Pitt', 40.44, -79.96],
      ['Rush', 41.87, -87.67],
      ['Tufts', 42.35, -71.06],
    ],
  ];
  const PENALTY = { commutable: 0, drivable: 1, apart: 2.5 };
  const bandOf = (mi) => (mi <= 40 ? 'commutable' : mi <= 400 ? 'drivable' : 'apart');
  const milesText = (mi) =>
    `${(mi < 100 ? Math.round(mi) : mi < 1000 ? Math.round(mi / 10) * 10 : Math.round(mi / 50) * 50).toLocaleString('en-US')} mi`;

  /** board.count sets how many programs each partner has (2 to 12); board.programs replaces the names. */
  PW.world = (board, stage, shape = {}) => {
    const N = Math.max(2, Math.min(12, board.count || 12));
    const PROGRAMS = (board.programs || DEFAULT_PROGRAMS).map((list) => list.slice(0, N));
    const miles = (r, c) => {
      const [, la1, lo1] = PROGRAMS[0][r];
      const [, la2, lo2] = PROGRAMS[1][c];
      const rad = Math.PI / 180;
      const a =
        Math.sin(((la2 - la1) * rad) / 2) ** 2 +
        Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(((lo2 - lo1) * rad) / 2) ** 2;
      return 3959 * 2 * Math.asin(Math.sqrt(a));
    };
    // Grid geometry: 66 px cells, centred where a 12 x 12 grid sits.
    const STEP = 66;
    const GX = 228 + (12 - N) * (STEP / 2);
    const GY = 760;

    const tokens = [];
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const mi = miles(r, c);
        tokens.push({
          r,
          c,
          k: r * N + c,
          gx: GX + c * STEP + STEP / 2,
          gy: GY + r * STEP + STEP / 2,
          mi,
          band: bandOf(mi),
        });
      }
    const circle = (n) =>
      h('i.abs', {
        style: `width:100px;height:100px;margin:-50px 0 0 -50px;border-radius:50%;background:var(--partner-${n});mix-blend-mode:multiply`,
      });

    // The pairs wait in list order. At first that is rank alone; each answer teaches it
    // how much distance matters, and a lot of rows move at once.
    const rankFor = (w) => {
      const at = [];
      tokens
        // A storyboard can set "distance": then every 100 miles costs that many ranks per
        // answer, instead of a fixed cost for each distance band.
        .map((K) => ({
          k: K.k,
          score: K.r + K.c + (board.distance ? ((w / 1.5) * board.distance * K.mi) / 100 : w * PENALTY[K.band]),
        }))
        .sort((x, y) => x.score - y.score || x.k - y.k)
        .forEach((x, slot) => (at[x.k] = slot));
      return at;
    };
    const ranks = [rankFor(0)];
    const reorders = [];
    // Where the pairs wait: under the scene when tall or square, beside it when wide.
    const POOL = shape.pool || { x: 81, y: 1436, cols: 18 };
    const poolXY = (slot) => ({
      x: POOL.x + (slot % POOL.cols) * 54,
      y: POOL.y + Math.floor(slot / POOL.cols) * 54,
    });

    const world = {
      N,
      PROGRAMS,
      STEP,
      GX,
      GY,
      tokens,
      milesText,
      poolXY,
      /** The band a scene uses when it shows the waiting pairs under it. */
      poolFrame: shape.pool ? [450, 1420] : [450, 1890],
      /** Set by the grid scene: when (in clip time before retiming) it starts and ends. */
      grid: null,
      /** Which scenes are on the storyboard, so a scene can tell what comes before and after. */
      has: {},
      tok: (r, c) => tokens[r * N + c],
      name: (K) => `${PROGRAMS[0][K.r][0]} · ${PROGRAMS[1][K.c][0]}`,
      /** Adds the token circles to the stage. Called once, by the first scene that uses them. */
      showTokens() {
        if (tokens[0].a) return;
        tokens.forEach((K) => {
          K.a = circle(1);
          K.b = circle(2);
          stage.append(K.a, K.b);
        });
      },
      /** An answer at time `at` reorders the waiting pairs. Returns the order before it. */
      answer(at) {
        const before = ranks[ranks.length - 1];
        ranks.push(rankFor(1.5 * ranks.length));
        reorders.push(at);
        return before;
      },
      /** Slot of each pair once every answer on the storyboard is in. */
      finalRank: () => ranks[ranks.length - 1],
      /** The pair in a given final slot. */
      finalAt: (slot) => tokens[ranks[ranks.length - 1].indexOf(slot)],
      /** Where pair k waits at time t. */
      poolAt(k, t) {
        let at = poolXY(ranks[0][k]);
        reorders.forEach((when, i) => {
          const to = poolXY(ranks[i + 1][k]);
          // Rows nearer the top settle first, so the change ripples down the list.
          const u = p(t, when + ranks[i + 1][k] * 0.002, 0.6, E.inOut);
          at = { x: lerp(at.x, to.x, u), y: lerp(at.y, to.y, u) };
        });
        return at;
      },
    };
    return world;
  };
})();
