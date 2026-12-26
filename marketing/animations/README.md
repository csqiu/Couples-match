# Social video animations

Short vertical (1080 × 1920) animations for social media videos. Each one is a small web
page that draws itself from the app's real colors, fonts and logo, so it stays on brand.

| File | What it shows | Length |
| --- | --- | --- |
| `1a-logo-wipe` | The logo; each look wipes in as a circle from the mark, then the default | 8 s |
| `1b-logo-reel` | A phone; the looks spin past like a reel and land on the default | 8 s |
| `1d-logo-cuts` | 1a with hard cuts instead of wipes; the logo keeps one size and position | 8 s |
| `1e-logo-plain` | 1d without the look names, and the web address as a large pill | 8 s |
| `1c-logo-grid` | All 16 looks as tiles; a highlight lands on the default, which fills the screen | 8 s |
| `2a-pairs-collapse` | Two lists become a 10 × 10 grid of pairs, get shuffled, and fall into a heap | 10 s |
| `2b-pairs-tangle` | Two lists, a line for every pair, then a tangle | 10 s |
| `2c-pairs-tower` | Two lists become a stack of 225 pairs that sways and comes down | 10 s |
| `2d-pairs-tower-12` | 2c with 12 programs each (144 pairs) | 10 s |
| `3a-steps-phone` | The steps as screens in a phone | 15 s |
| `3b-steps-morph` | The steps as one continuous shot; the top pair becomes the logo | 15 s |
| `3c-steps-poster` | The steps as dark, poster-style cuts | 15 s |
| `3e-steps-full` | The long version: 12 programs each, shows that only the comparisons that matter get asked, the finished list, then the logo with a large web address | 30 s |
| `3f-steps-minute` | 3e at half speed | 60 s |
| `3g-steps-voiced` | 3e rebuilt from a storyboard, each scene stretched or squeezed to follow a recorded voice-over | 46.5 s |
| `3d-steps-list` | 3b, but the pairs line up as the finished list before the logo | 18 s |

## Preview

Open `index.html` in a browser to see them all playing, or open one page on its own.
Add `?captions=0` to the address to hide the captions.

Storyboard clips (below) load a JSON file, which a browser only allows from a server. Run
`python3 -m http.server` in this folder and open
`http://localhost:8000/board.html?board=3g-steps-voiced`.

## Make the videos

Needs Node, Playwright (with Chromium), ffmpeg and an internet connection (for Google Fonts).

```bash
node marketing/animations/render.mjs                      # all of them, 30 fps
node marketing/animations/render.mjs 1a-logo-wipe --fps 60
node marketing/animations/render.mjs 2b-pairs-tangle --clean   # no captions
```

The MP4s land in `marketing/animations/out/` (not committed).

## Sound

`1a`, `1d`, `1e`, `2c`, `2d`, `3e` and `3f` have quiet sound effects: soft notes, pops, ticks and
whooshes timed to what happens on screen. Nothing is recorded; `sound.mjs` synthesizes
every sound, so there are no audio files and nothing to license. Each of those scripts
lists its cues in `window.__sounds`, worked out from the same timings as the pictures.

The tower's collapse has five sounds: `clatter` (the default), `beads`, `paper`, `cascade`
and `drop`. `2d-pairs-tower-12` uses `drop`. Try another with `--set fall=beads`, or
`?fall=beads` on the page.

Render with `--wav` to keep the sound effects as a separate file for mixing with a voice
track. Voice recordings are not kept in this repo.

```bash
node marketing/animations/render.mjs 3e-steps-full --sound-only   # new sound, same pictures
node marketing/animations/render.mjs 3e-steps-full --silent       # no sound
node marketing/animations/render.mjs 2d-pairs-tower-12 --sound-only --set fall=beads
```

## Storyboards

A storyboard is a JSON file in `boards/` that lists scenes from `scenes/` in order.
`board.html` plays it, and `render.mjs` renders it by name like any other clip:

```bash
node marketing/animations/render.mjs 3g-steps-voiced --fps 60 --wav
node marketing/animations/render.mjs example-short
```

```json
{
  "count": 12,
  "scenes": [
    { "scene": "lists", "at": 0, "pins": { "tidy": 4.6 } },
    { "scene": "grid", "at": 9.7, "pins": { "total": 13.4 } },
    { "scene": "ending" }
  ]
}
```

- `--shape reel` is tall (1080 x 1920) with the whole drawing shrunk into the middle 4:5 of the
  frame and away from the sides, for apps such as Instagram that crop a 9:16 video in previews
  and on tall phones. Files are named `name-reel.mp4`.
- `count` is how many programs each partner has (3 to 12).
- `distance` (optional) makes every 100 miles between a pair cost that many ranks per answer, so the lists favour nearby pairs; without it each distance band has a fixed cost.
- `at` is the second the scene should start. `pins` name a moment inside the scene and the
  second it should happen. Leave both out and the scenes play at their natural pace.
- Between those times the pictures follow a smooth curve. Sound effects move to their new
  times; they are never sped up or slowed down.
- `duration` cuts the clip at that second. `ends` is when the last scene would finish.
- `"title": null` on a scene hides its step title; `"title": { "word": "…", "sub": "…" }` changes it.

| Scene | What it shows | Parameters | Moments to pin |
| --- | --- | --- | --- |
| `lists` | Two lists appear and get dragged into order | | `tidy`, `ranked` |
| `grid` | Every pair forms in a grid, with a counter | | `total` |
| `number` | The pairs drop into a pool and a big number counts up | `value`, `above`, `below`, `note` | `start`, `counted` |
| `this-or-that` | Two pairs come up as cards, one is picked, the pool reorders | `options`, `pick` | `locked`, `asked`, `picked`, `moved` |
| `loop` | Three pairs chase in a circle, then line up | `question`, `fixed` | `caught`, `fixed` |
| `list` | The top pairs become the finished list; with `magic`, sparkles float across it under two captions | `rows`, `magic` | `rows`, `magic`, `math` |
| `ending` | The top pair becomes the logo; tagline and address. `look` dresses it in a warm-up font and colour scheme | `tagline`, `address`, `look` | `logo`, `address` |
| `card` | Plain words, for a sentence with no picture yet | `text`, `small`, `length` | `shown` |
| `stages` | A pair for each stage of a relationship; closer couples overlap more | `stages`, `close` | `rows`, `look` |
| `myth` | A pair shut in a "same city" ring; the ring breaks and they sit at any distance | `before`, `after` | `flex` |
| `lines` | A rank list where each line is a pair; the match reads down to the first that works | `pairs`, `match` (`false`: no line works and both drop off), `found`, `alone` | `pairs`, `scan`, `match`, `alone` |
| `follow` | Your partner lands in a city and you follow, twice; then you keep a dream program | `places`, `dream`, `rules` | `first`, `second`, `dream` |
| `dial` | A slider from "a little" to "a lot" moves the pair apart or together | `ask`, `stops` | `little`, `lot`, `between` |
| `kept` | Two solo lists become the sides of a grid with a pair in every cell | `count`, `after` | `merge`, `all` |
| `build` | A messy pile of list lines straightens into a numbered list as three steps light up | `rows`, `worry`, `steps` | `help`, `rank`, `questions`, `list` |
| `couple` | Two partners side by side, each with a specialty and a short list; then their top pair forms | `names`, `specialties`, `label`, `top` | `first`, `second`, `top`, `both` |
| `question` | Two lines of the list with a "?" between them, which turns into "=" | `notes`, `answer` | `stuck`, `ask`, `first`, `second`, `matter` |
| `box` | A 2 × 2 grid of the two partners' programs: if two opposite pairs are possible, so is the corner, and it is higher on the list | `says`, `after` | `grid`, `pairs`, `rows`, `cols`, `corner`, `above`, `match` |
| `swap` | Two lines trade places back and forth while the match under them stays the same | `label`, `same` | `swap`, `same` |
| `hundred` | A 10 × 10 grid of pairs; some get tied two by two with an "=" | `side`, `says`, `after` | `grid`, `many`, `cant` |
| `skip` | A this-or-that question is stamped "Skipped"; the two lines get a tag | `ask`, `stamp`, `tag`, `after` | `ask`, `skip`, `mark`, `calm` |
| `opener` | The title card of a clip in a series: a small logo, then the title | `text`, `small`, `length` | `title` |
| `two-ways` | A grid of every pair is read row by row into list A, then column by column into list B | none | `a1`, `a2`, `a3`, `b1`, `b2`, `b3` |
| `side-by-side` | Lists A and B next to each other, a line from each pair to its place on the other list | `ask` | `lines`, `pick` |
| `run` | The match is run on both lists for made-up outcomes; the same pair is marked on both | `outcomes`, `same`, `sub` | `run`, `last` |
| `tidy` | The two lists become one readable list, with an "Either order" tag on rows that could swap | `tag`, `says` | `merge`, `pairwise`, `tags` |
| `settled` | On the grid, arrows run from a pair to pairs worse for both partners; then the pairs drop into the pool | `sources`, `says`, `small` | `first`, `fall` |
| `tradeoff` | Two pairs side by side the ranks cannot order, each with a "?" | `rounds`, `cant`, `you` | `first`, `second`, `cant`, `you` |
| `ripple-list` | The picked pair locks above the other with a "Rule" mark, three dials settle, many rows move | `rows`, `picked`, `other`, `after`, `dials`, `tag`, `says` | `rule`, `dials`, `move` |
| `warmup` | The theme warm-up: fonts and colour schemes get ranked, a this-or-that, 16 looks fall into order, the top one fills the screen | `fonts`, `palettes`, `says` | `fonts`, `colours`, `ask`, `looks`, `top` |
| `net` | A couple's list, then a dashed "safety net" block under it: each program with No Match | `pairs`, `tag`, `order`, `ensure` | `main`, `mine`, `theirs`, `order`, `ensure` |
| `half` | One row with a program pill and a grey "No Match" pill, and the No Match code | `program`, `code`, `says`, `small` | `row`, `code` |
| `caught` | The match reads down the list with its net and stops at one row; in the net one circle lands, the other waits | `pairs`, `stop`, `says`, `after`, `sub` | `scan`, `stop`, `after` |
| `auto` | Pairwise adds the No Match block, a switch keeps it at the end, a checklist ticks off | `pairs`, `tag`, `switch`, `checks` | `add`, `switch`, `checks` |
| `expand` | Two ranked lists, then the couple's list written out a block at a time; it scrolls, then shrinks to thin bars with a No Match block | `block`, `total`, `net` | `write`, `more`, `total`, `nomatch` |
| `same` | Each partner's own list with their solo result ringed; the match reads down the couple's list to the same two programs | `solo`, `says`, `own`, `list` | `scan`, `hit` |
| `choice` | One row with close programs moves up; two cards, locks on the rows that stayed, then the logo | `top`, `moved`, `to`, `cards`, `tag`, `says`, `point` | `move`, `alone`, `unless`, `chose`, `point` |
| `full` | The finished list: top rows with distances, the No Match rows, the row count | `pairs`, `count`, `says` | `count` |
| `result` | A Match Day card with the matched pair, then a closing note and a "next video" pill | `pair`, `head`, `good`, `note`, `next` | `open`, `good`, `caveats` |
| `limit` | A big "300", then a table of the rows a couple needs by programs each; cells over the limit turn red | `limit`, `sizes`, `most`, `over`, `small` | `cap`, `table`, `over` |
| `seats` | Both partners at one program: two open spots fit both; with one spot, either fits but not both | `program`, `says` | `need`, `either`, `both`, `compete` |
| `knock` | Four programs in a ring; the couple takes two spots and the people there push on around the ring | `says` | `unit`, `push`, `bump`, `back`, `differ` |
| `verdict` | Numbered rows; some get a tag and step back, one is picked out | `rows`, `tag`, `tagged`, `pick`, `says`, `small` | `theory`, `one`, `good` |
| `apart` | The logo's two circles drift apart, then come back together | `says` | `break`, `sorry`, `back` |
| `higher` | Two pairs side by side; a tick for each way the first is at least as good, then it goes above with no question | `pairs`, `checks`, `says` | `me`, `you`, `near`, `higher` |
| `outcome` | A made-up Match Day result read down the list: a strip of each partner's reach on top, rows out of reach crossed out or dimmed, the first row left ringed | `can`, `rows`, `cross`, `preset`, `alone`, `says` | `mine`, `yours`, `read`, `match`, `ask`, `fix` |
| `tries` | More made-up results one after another on the same strip and list; the ring jumps each time | `tries`, `last`, `rings`, `each`, `rows` | `try1`, `try2`, …, `last` |
| `reach` | Each partner's list, large, with a tick on every program they could get | `can` | `mine`, `yours` |
| `envelope` | A Match Day envelope opens and a letter slides up | `front`, `letter` | `open` |
| `gut` | The match row as one big card: a tick for yes; for no it shakes and another row is dragged above it | `match`, `other`, `says` | `ask`, `yes`, `no`, `drag` |
| `sheet` | A plain spreadsheet, three columns filling in | `heads`, `rows` | `fill` |
| `step` | One stop on a timeline as a full-screen card in its own look: date, headline, what to do, a rail of dots; the logo's circles close up stop by stop | `date`, `word`, `lines`, `look`, `n`, `of`, `exit`, `length` | `word` |

The pairs are one shared cast (`scenes/world.js`) that every scene moves in turn, so a pair
can travel from the grid to the list to the logo. The scenes from `stages` down
draw their own circles with the helpers in `scenes/kit.js` and do not use the cast; a title
without a step number (`"title": { "word": …, "sub": … }`) is fine. The last six are for `boards/test-your-list-before-you-certify-it.json` (`"count": 5`) `higher` is for `boards/how-this-or-that-builds-your-list.json` and `step` is for `boards/couples-match-timeline.json`, which has no voice: render it with `render.mjs --board … --shape reel --silent` and add music when posting. The five before it are for `boards/three-catches.json` and the five before those for `boards/no-worse-off.json`; none of these uses the cast. The four before them are for `boards/no-match-rows.json`. The four before those are for `boards/this-or-that.json`; `settled` moves the shared cast, the other three hide it. The four after `opener` are for `boards/same-list.json` (`"count": 3`; `couple` takes `brief` and `note` there, and `box` takes `corner` and `ticks`). The six before `opener` are for `boards/order-doesnt-matter.json`, which sets `"count": 2` and its own
`"programs"`; they take the three list lines of that example from the two partners' first two
programs (`kit.trio`). `board.js` explains what a scene file has to provide. `3g-steps-voiced` was first built by hand on top of `3e-steps-full.js`;
the storyboard version matches it frame for frame.

Not built yet: the logo-through-the-looks and tower scenes (see `SPEC.md`).

### Shapes

A storyboard plays in three shapes: tall (1080 × 1920), square (1080 × 1080) and wide
(1920 × 1080). Add `--shape square`, `--shape tall,wide` or `--shape all` to `render.mjs`
or `make.mjs`, or put `"shapes": ["tall", "wide"]` in the storyboard. Each shape is a full render, so make
one shape at a time: ask which one is wanted first. Files for square and
wide get the shape in their name (`name-wide.mp4`). To preview one in a browser, add
`&shape=wide` to the `board.html` address.

Scenes are drawn once, for tall. Square and wide move a camera over that drawing: each
scene says which band of the tall layout it uses (`frame`), and the title sits above the
picture (square) or to its left (wide). When wide, the waiting pairs sit under the title
instead of under the scene. The sizes and positions are in `SHAPES` at the top of
`board.js`. The sound is the same for every shape.

## Draft a clip from the script alone

```bash
node marketing/animations/make.mjs draft marketing/animations/boards/how-it-works.json
```

No recording needed. The tool guesses when each word would be said (215 words a minute;
change it with `--wpm 180`), times the scenes to that, and writes to `out/<name>/`:
`<name>-draft.mp4` with sound effects only, and `cues.txt`, the script split by scene with
the time each one starts. Paste the cues into a teleprompter and record against the draft.
Give a scene a `"label"` to name its cue; otherwise the scene type is used. Add
`--voice scratch.m4a` to time the draft from a rough recording instead of the guess.

## Fit a storyboard to a voice

```bash
pip install -r marketing/animations/requirements.txt
node marketing/animations/make.mjs refit marketing/animations/boards/how-it-works.json --voice recording.m4a
```

This transcribes the recording, lines its words up with the storyboard's `script`, retimes
the scenes, cleans the voice, mixes it with the sound effects, and writes to
`out/<name>/`: the MP4 with and without captions, `report.txt`, and a folder and zip for
DaVinci Resolve. Read the report: it lists words that differ from the script, how fast each
scene runs, and the loudness. Nobody listens inside the tool, so play the clip too.

A storyboard for this pins scenes to words in place of seconds:

```json
{
  "name": "how-it-works",
  "script": "Now combine the lists. With 12 programs each, that's 144 different possibilities.",
  "cut": { "after": "getpairwise.app" },
  "remove": ["um", { "words": "the", "nth": 2 }],
  "hold": 3,
  "mix": { "voice": -4, "effects": -9 },
  "scenes": [{ "scene": "grid", "from": "Now combine", "pins": { "total": { "after": "144", "offset": -0.2 } } }]
}
```

- `from` is the first words of the sentence the scene belongs to. The scene starts a
  quarter of a second before them.
- A pin is the words a moment should land on: `"words"` or `{ "on": "words" }` for when
  they start, `{ "after": "words" }` for when they end, with an optional `offset` in seconds.
- `cut` drops the recording `before` or `after` some words. `remove` takes words out of the
  middle, such as a stutter (`nth` picks the second or third time they are said).
- `hold` is how long the last picture stays after the voice ends. `mix` sets the voice and
  effects levels in dB.
- A new recording of the same script needs no changes to the storyboard: run the command again.

`fit.mjs` does the word matching (tests in `fit.test.mjs`), `transcribe.py` and `voice.py`
the speech-to-text and noise removal, `package.mjs` the Resolve timeline. The speech model
downloads from huggingface.co the first time.

## Change one

- Each page has a `.js` file with the same name. It calls `PW.run({ duration, render })`;
  `render(t)` draws the frame at `t` seconds. Nothing uses CSS transitions or timers, so
  the live page and the rendered video always match.
- `1d`, `1e`, `2d`, `3d` and `3f` reuse the script of `1a`, `2c`, `3b` and `3e`: their pages set
  `window.OPT` first to switch the variant on.
- `lib.js` and `lib.css` hold the shared pieces: easing, the logo, looks.
- `palettes.js` is generated from `apps/web/src/app/globals.css`. If the app's colors
  change, run `node marketing/animations/gen-palettes.mjs`.
- Program names and distances are made-up examples.

## One page made with HyperFrames

`hyperframes/match-timeline/` is a separate, smaller thing: the match calendar from January
on as one page, made with [HyperFrames](https://hyperframes.heygen.com) (HTML and a GSAP
timeline, rendered to MP4). It is cut for a 108 bpm song: one event pops in on the first
beat of every bar, and the look changes with it, opening from the middle of the page. The
events, the looks and the tempo are at the top of the script in `index.html`. The video
has no sound; start the song on its first beat when posting.

```bash
cd marketing/animations/hyperframes/match-timeline
npm run setup     # fetches GSAP and the fonts from npm (not kept in the repo)
npm run dev       # preview
npm run check
npm run render    # out/match-timeline-108bpm/match-timeline-108bpm.mp4
```
