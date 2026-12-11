// Fits a storyboard to a voice recording and makes the finished clip.
//   node marketing/animations/make.mjs draft boards/name.json [--voice scratch.m4a] [--wpm 215]
//   node marketing/animations/make.mjs refit boards/name.json --voice recording.m4a [--fps 60]
// --shape tall, square, wide, a list (tall,wide) or all picks the screen shapes; the default
// is the storyboard's "shapes", or tall. The sound is the same for every shape.
// draft without a recording guesses when each word would be said and makes the pictures and
// sound effects only, plus cues.txt for the teleprompter. With a recording, and for refit:
// It transcribes the recording, lines the words up with the storyboard's script, retimes
// the scenes, cleans the voice, mixes it with the sound effects and packages everything in
// marketing/animations/out/name/: the MP4 with and without captions, report.txt, and a
// folder (and zip) for DaVinci Resolve. Recordings stay out of the repo.
// Needs ffmpeg, zip, playwright, and the Python packages in requirements.txt.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cueText, estimate, fit } from './fit.mjs';
import { resolveFolder } from './package.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const voiceFile = flag('--voice');
const fpsFlag = flag('--fps');
const wpm = Number(flag('--wpm') ?? 215);
const shapeFlag = flag('--shape');
const [command, boardFile] = args;
const fps = fpsFlag ?? (command === 'draft' ? '30' : '60');
if (!['draft', 'refit'].includes(command) || !boardFile || (command === 'refit' && !voiceFile)) {
  console.error(`Usage: node make.mjs draft boards/name.json [--voice scratch.m4a] [--wpm 215] [--fps 30]
       node make.mjs refit boards/name.json --voice recording.m4a [--fps 60]
       Add --shape tall,square,wide (or all) for other screen shapes.`);
  process.exit(1);
}

const run = (cmd, cmdArgs, quiet = false) => {
  const r = spawnSync(cmd, cmdArgs, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) {
    console.error(r.stderr || r.stdout);
    throw new Error(`${cmd} failed`);
  }
  if (!quiet && r.stdout.trim()) console.log(r.stdout.trim());
  return r;
};
const ffmpeg = (...a) => run('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
/** Loudness (LUFS) and true peak (dBFS) of a sound file. */
const measure = (file) => {
  const text = run('ffmpeg', ['-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], true).stderr;
  const tail = text.slice(text.lastIndexOf('Summary:'));
  return { lufs: Number(/I:\s+(-?[\d.]+)/.exec(tail)[1]), peak: Number(/Peak:\s+(-?[\d.]+)/.exec(tail)[1]) };
};

const board = JSON.parse(readFileSync(resolve(boardFile), 'utf8'));
const name = board.name;
const ALL_SHAPES = ['tall', 'square', 'wide'];
const asked = shapeFlag ? shapeFlag.split(',') : (board.shapes ?? ['tall']);
const shapes = asked.includes('all') ? ALL_SHAPES : asked;
const odd = shapes.find((s) => ![...ALL_SHAPES, 'reel'].includes(s));
if (odd) {
  console.error(`There is no shape called "${odd}". Use tall, reel, square, wide or all.`);
  process.exit(1);
}
/** What a shape adds to a file name: nothing for tall. */
const tail = (shape) => (shape === 'tall' ? '' : `-${shape}`);
const out = join(here, 'out', name);
const work = join(out, 'work');
mkdirSync(work, { recursive: true });
const report = [];
const say = (line) => {
  console.log(line);
  report.push(line);
};

// 1. What was said, and when. A draft without a recording guesses from the script.
let words;
if (voiceFile) {
  console.log('Transcribing…');
  const wordsFile = join(work, 'words.json');
  run('python3', [join(here, 'transcribe.py'), resolve(voiceFile), wordsFile]);
  words = JSON.parse(readFileSync(wordsFile, 'utf8'));
} else words = estimate(board.script || '', wpm);

// 2. Fit the storyboard to it.
const fitted = fit(board, words);
const fittedFile = join(work, 'board.json');
writeFileSync(fittedFile, JSON.stringify(fitted.board, null, 2));
say(`${name}: ${fitted.board.duration} s; the voice runs from ${fitted.offset.toFixed(2)} s to ${fitted.voiceEnd} s.`);
// Cues for the teleprompter on the review page: record the final voice against these.
writeFileSync(join(out, 'cues.txt'), `${cueText(fitted.cues)}\n`);
if (voiceFile) {
  say('');
  say('Script against the recording');
  say(
    fitted.notes.length
      ? fitted.notes.map((n) => `  ${n}`).join('\n')
      : '  Every word of the script was heard, with nothing extra.',
  );
} else say(`No recording: word times are a guess at ${wpm} words a minute.`);

// 3. Pictures and sound effects.
console.log('Rendering…');
const render = (...extra) =>
  run('node', [join(here, 'render.mjs'), name, '--board', fittedFile, '--out', work, '--fps', fps, ...extra], true);
// The sound effects are the same for every shape, so they are made once.
shapes.forEach((shape, i) => {
  render('--shape', shape, i ? '--silent' : '--wav');
  render('--shape', shape, '--clean', '--silent');
});
const effects = join(work, `${name}${tail(shapes[0])}.wav`);
const timeline = JSON.parse(readFileSync(join(work, `${name}.timeline.json`), 'utf8'));
say('');
say('Scenes (speed is against the scene’s natural pace)');
timeline.forEach((S, i) => {
  const speed = S.length / (S.until - S.at);
  const warn = speed > 1.6 ? '  <- fast: give it more of the script' : speed < 0.3 ? '  <- very slow' : '';
  say(
    `  ${String(i + 1).padStart(2)}. ${S.scene.padEnd(13)} ${S.at.toFixed(1).padStart(5)} s  ${speed.toFixed(2)}x${warn}`,
  );
});

// A draft without a recording stops here: pictures and sound effects only.
if (!voiceFile) {
  for (const shape of shapes)
    for (const variant of ['', '-clean']) {
      // prettier-ignore
      ffmpeg('-i', join(work, `${name}${tail(shape)}${variant}.mp4`), '-i', effects, '-map', '0:v', '-map', '1:a',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
        join(out, `${name}-draft${tail(shape)}${variant}.mp4`));
    }
  writeFileSync(join(out, 'report.txt'), `${report.join('\n')}\n`);
  console.log(
    `\nDraft: ${out}\nRecord the voice against ${name}-draft${tail(shapes[0])}.mp4 (cues.txt has the teleprompter text), then run refit.`,
  );
  process.exit(0);
}

// 4. The voice: noise, cuts and levels in Python, then tone and loudness in ffmpeg.
console.log('Cleaning the voice…');
const planFile = join(work, 'plan.json');
writeFileSync(planFile, JSON.stringify({ segments: fitted.segments, phrases: fitted.phrases, quiet: fitted.quiet }));
const rough = join(work, 'voice-rough.wav');
run('python3', [join(here, 'voice.py'), resolve(voiceFile), rough, planFile]);
const duration = fitted.board.duration;
const delay = Math.round(fitted.offset * 1000);
const voice = join(work, 'voice.wav');
// prettier-ignore
ffmpeg('-i', rough, '-af', [
  'agate=threshold=0.006:ratio=2:range=0.25:attack=6:release=220',        // quieter breaths
  'equalizer=f=220:t=q:w=1:g=-2', 'equalizer=f=3000:t=q:w=1:g=1.5',       // less mud, a little clarity
  'deesser=i=0.75:m=0.7:f=0.45:s=o', 'highshelf=f=7500:g=-2.5',           // softer S sounds
  'acompressor=threshold=-20dB:ratio=2.5:attack=10:release=180:makeup=2',
  `adelay=${delay}`, 'loudnorm=I=-16:TP=-1.5:LRA=6', 'alimiter=limit=0.84',
  `apad=whole_dur=${duration}`, `atrim=end=${duration}`,
].join(','), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', voice);
// The recording as it was, cut the same way, for anyone who wants to redo the clean-up.
const original = join(work, 'voice-original.wav');
const cuts = fitted.segments.map((s, i) => `[0:a]atrim=start=${s.a}:end=${s.b},asetpts=PTS-STARTPTS[s${i}]`);
// prettier-ignore
ffmpeg('-i', resolve(voiceFile), '-filter_complex',
  `${cuts.join(';')};${fitted.segments.map((_, i) => `[s${i}]`).join('')}concat=n=${fitted.segments.length}:v=0:a=1,` +
  `adelay=${delay}:all=1,apad=whole_dur=${duration},atrim=end=${duration}[o]`,
  '-map', '[o]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', original);

// 5. Mix: the effects sit under the voice and dip a little further while it speaks.
const mix = { voice: 0, effects: -9, ...board.mix };
const mixed = join(work, 'mix.wav');
// prettier-ignore
ffmpeg('-i', voice, '-i', effects, '-filter_complex',
  `[0:a]volume=${mix.voice}dB,asplit=2[vo][key];[1:a]volume=${mix.effects}dB[s];` +
  `[s][key]sidechaincompress=threshold=0.03:ratio=3:attack=15:release=350[duck];` +
  `[vo][duck]amix=inputs=2:normalize=0,alimiter=limit=0.89,atrim=end=${duration}[m]`,
  '-map', '[m]', '-c:a', 'pcm_s24le', mixed);
const v = measure(voice);
const m = measure(mixed);
say('');
say('Sound');
say(`  Voice ${v.lufs} LUFS, peak ${v.peak} dB. Mix ${m.lufs} LUFS, peak ${m.peak} dB.`);
say(`  In the mix the voice is at ${mix.voice} dB and the effects at ${mix.effects} dB.`);

// 6. Package.
for (const shape of shapes)
  for (const variant of ['', '-clean'])
    // prettier-ignore
    ffmpeg('-i', join(work, `${name}${tail(shape)}${variant}.mp4`), '-i', mixed, '-map', '0:v', '-map', '1:a',
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart',
      join(out, `${name}${tail(shape)}${variant}.mp4`));
const folder = join(out, `${name} for Resolve`);
rmSync(folder, { recursive: true, force: true });
mkdirSync(join(folder, 'media'), { recursive: true });
for (const shape of shapes)
  for (const [variant, file] of [
    ['', 'picture-captions'],
    ['-clean', 'picture-no-captions'],
  ])
    // prettier-ignore
    ffmpeg('-i', join(work, `${name}${tail(shape)}${variant}.mp4`), '-an', '-c:v', 'copy',
      join(folder, 'media', `${file}${tail(shape)}.mp4`));
copyFileSync(voice, join(folder, 'media', 'voice-processed.wav'));
copyFileSync(original, join(folder, 'media', 'voice-original.wav'));
copyFileSync(effects, join(folder, 'media', 'sound-effects.wav'));
copyFileSync(mixed, join(folder, 'media', 'final-mix.wav'));
// One timeline for each shape; they share the sound files.
const made = resolveFolder({ name, duration, fps: Number(fps), mix, timeline, shapes });
made.timelines.forEach((T) => writeFileSync(join(folder, T.file), T.fcpxml));
writeFileSync(join(folder, 'READ ME.txt'), made.readme);
const zip = join(out, `${name}-resolve.zip`);
rmSync(zip, { force: true });
const zipped = spawnSync('zip', ['-qr', zip, `${name} for Resolve`], { cwd: out });
if (zipped.status !== 0) say('  Could not make the zip (is zip installed?); the Resolve folder is still there.');
writeFileSync(join(out, 'report.txt'), `${report.join('\n')}\n`);
console.log(`\nDone: ${out}`);
