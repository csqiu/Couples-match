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
| `3g-steps-voiced` | 3e with each scene stretched or squeezed to follow a recorded voice-over | 46.5 s |
| `3d-steps-list` | 3b, but the pairs line up as the finished list before the logo | 18 s |

## Preview

Open `index.html` in a browser to see them all playing, or open one page on its own.
Add `?captions=0` to the address to hide the captions.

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

`3g-steps-voiced` sets `window.OPT.warp`: a list of `[time in this clip, time in 3e]` pairs
that says when each moment of 3e should happen. The pictures follow a smooth curve through
those points, and each sound effect moves to its new time without being sped up or slowed
down. Render it with `--wav` to keep the sound effects as a separate file for mixing with a
voice track. The voice recording itself is not in this repo.

```bash
node marketing/animations/render.mjs 3e-steps-full --sound-only   # new sound, same pictures
node marketing/animations/render.mjs 3e-steps-full --silent       # no sound
node marketing/animations/render.mjs 2d-pairs-tower-12 --sound-only --set fall=beads
```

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
