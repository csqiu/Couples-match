# Animation tool: spec

A command that turns a script or a voice recording into a finished Pairwise clip, in the
look and sound of the clips in this folder. Steps 1 and 2 of the build order are done for the
scenes that come from `3e-steps-full.js`; `README.md` describes what works today.

## Decisions

1. **No AI inside the tool.** The storyboard is drafted in a Claude Code session from the
   script, then the tool runs it. The tool needs no API key.
2. **It is a command in this repo**, in `marketing/animations`.
3. **Transcription runs in the cloud environment.** The speech-to-text model
   (faster-whisper, `small.en`) downloads from huggingface.co; the Couples-match
   environment allows `huggingface.co` and `us.aws.cdn.hf.co` for this. Set
   `HF_HUB_DISABLE_XET=1` and hand the model audio decoded by ffmpeg.
4. **Two passes.** A draft is made from text or a scratch recording. The final voice is
   then recorded against the draft, and the tool fits everything back together.
5. **Three shapes**: tall (1080 × 1920), square (1080 × 1080) and wide (1920 × 1080).

## The two passes

**Pass 1, draft.** Input is a script, or a scratch recording that gets transcribed. The
tool makes a storyboard and renders a draft with sound effects. With text only, timing is
estimated at 215 words a minute. The draft comes with teleprompter cues for the review
page, so the final voice can be recorded while watching it.

**Pass 2, refit.** Input is the final recording and the same storyboard. The tool
transcribes the recording, lines its words up with the storyboard, retimes every scene to
the new voice, cleans the voice, mixes, and packages. Nothing is re-authored: the
storyboard pins scenes to words, not to times, so a new recording only changes the timing.

## Storyboard

One JSON file per clip, kept in `marketing/animations/boards/`. It is the only thing a
person edits.

```json
{
  "name": "3g-steps-voiced",
  "shapes": ["tall"],
  "script": "Couples matching? Let me show you why ...",
  "scenes": [
    { "scene": "lists", "from": "Couples matching", "count": 12, "pins": { "ranked": "applying individually" } },
    { "scene": "grid", "from": "Now combine", "pins": { "total": "144" } },
    { "scene": "number", "from": "So how do we", "value": 10296, "pins": { "counted": "10,000" } },
    { "scene": "ending", "from": "So go ahead", "hold": 3 }
  ],
  "cut": { "after": "getpairwise.app" }
}
```

- `from` is the first words of the sentence where the scene starts.
- `pins` name a moment inside the scene and the spoken words it should land on.
- `cut` drops part of the recording. Stutters and misspoken words are listed the same way.

## Scene library

Each scene is one file in `marketing/animations/scenes/`. It exports its natural length,
how far it may stretch, its named moments, a `render(t, layout)` function and its sound
cues. Scenes draw from scratch for any time `t`, as the clips do today.

| Scene | Taken from | Parameters |
| --- | --- | --- |
| `looks` | `1a-logo-wipe.js` | length, ending look |
| `lists` | `3e-steps-full.js` | program names, count |
| `grid` | `3e-steps-full.js` | count |
| `tower` | `2c-pairs-tower.js` | count, collapse sound |
| `number` | `3e-steps-full.js` | value, lines above and below |
| `this-or-that` | `3e-steps-full.js` | the two options, which wins |
| `loop` | `3e-steps-full.js` | labels |
| `list` | `3e-steps-full.js` | rows shown |
| `ending` | `1a-logo-wipe.js`, `3e-steps-full.js` | tagline, address, hold |
| `card` | new | text |

A script with no matching scene gets a `card` until a scene is written for it.

**Shapes.** Scenes are drawn once, for tall. Square and wide move a camera over that
drawing and put the title above or beside it; each scene names the band of the tall layout
it uses. (The first plan was a layout object per shape; the camera needs no change to the
scenes and keeps tall exactly as it was.)

**Look and sound.** Colours, fonts and the mark stay in `lib.js`, `lib.css` and
`palettes.js`. Sounds stay in `sound.mjs`: synthesized, pentatonic, peak near −9 dB.
Retiming moves a sound; it never changes its speed or pitch.

## Pipeline

| Step | What it does | State |
| --- | --- | --- |
| Transcribe | Word times from a recording | Works by hand; not yet a command |
| Align | Match transcript words to the storyboard's script; report words that differ | New |
| Time | Turn pins into warp anchors (`PW.warp` in `lib.js`) | Warp exists; pin solving is new |
| Render | Frames to MP4, with and without captions (`render.mjs`) | Exists |
| Voice | Trim, remove room noise, level phrases, de-ess, compress, −16 LUFS | Done by hand for 3G; not yet a command |
| Mix | Effects under the voice, dipping while it speaks | Done by hand for 3G |
| Package | MP4s, separate sound files, Resolve timeline folder | Done by hand for 3G |

## Commands

```bash
node marketing/animations/make.mjs draft boards/name.json
node marketing/animations/make.mjs draft boards/name.json --voice scratch.m4a
node marketing/animations/make.mjs refit boards/name.json --voice final.m4a
```

Output goes to `marketing/animations/out/name/`. Recordings are never committed.

## Checks the tool runs

- Every pin found in the transcript; a missing one stops the run and names the words.
- No scene stretched or squeezed past its limits; the report lists each scene's speed.
- Transcript against script: words that were added, dropped or changed.
- Loudness and peak of the voice and of the mix.

Nobody listens or watches inside the tool. The person reviewing the clip is the last check.

## Build order

1. Scene library, tall only, and the storyboard format. Rebuild 3G from a storyboard and
   compare frames with the hand-built one.
2. `refit`: transcribe, align, time, voice, mix, package.
3. `draft` from text, with teleprompter cues. Built.
4. Square and wide layouts. Built, as a camera over the tall layout (see the README).
