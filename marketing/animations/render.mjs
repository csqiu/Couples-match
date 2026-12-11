// Renders animation pages to 1080x1920 MP4s, frame by frame.
//   node marketing/animations/render.mjs [name ...] [--fps 30] [--clean] [--still 2.5]
//                                        [--silent] [--sound-only] [--wav] [--set fall=beads]
//                                        [--board file.json] [--out folder] [--shape wide]
// --clean renders without captions (name-clean.mp4). --still writes one PNG at that time.
// Pages that list sound cues get a sound track; --silent leaves it off and --wav also
// keeps the sound track as name.wav. --sound-only keeps
// the pictures of an MP4 that is already rendered and only replaces its sound. --set passes
// an option to the page (as ?key=value) and adds the value to the file name; with
// --sound-only it starts from the plain MP4 if that variant is not rendered yet.
// A name with no page of its own but a storyboard in boards/name.json plays through board.html.
// --board plays that storyboard file under the given name, and --out picks the output folder;
// make.mjs uses both. A storyboard also gets name.timeline.json: when each scene plays.
// --shape square or wide renders a storyboard at 1080x1080 or 1920x1080 (name-square.mp4).
// Needs playwright (with Chromium) and ffmpeg on the PATH. Output: marketing/animations/out/
import { spawn } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { soundTrack } from './sound.mjs';

// require() also finds a globally installed Playwright, which import does not.
const { chromium } = createRequire(import.meta.url)('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const fps = Number(flag('--fps') ?? 30);
const still = flag('--still');
const set = flag('--set');
const boardFlag = flag('--board');
const outFlag = flag('--out');
const shape = flag('--shape') ?? 'tall';
const SIZES = { tall: [1080, 1920], reel: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] };
if (!SIZES[shape]) throw new Error(`--shape must be tall, reel, square or wide, not "${shape}".`);
const clean = args.includes('--clean');
const silent = args.includes('--silent');
const soundOnly = args.includes('--sound-only');
const keepWav = args.includes('--wav');
const names = args.filter((a) => !a.startsWith('--'));
const pages = names.length
  ? names
  : [
      ...readdirSync(here)
        .filter((f) => /^\d\w-.*\.html$/.test(f))
        .map((f) => f.replace('.html', '')),
      ...readdirSync(join(here, 'boards'))
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.replace('.json', '')),
    ];
const out = outFlag ?? join(here, 'out');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
for (const name of pages) {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error(`[${name}]`, e.message));
  const boardFile = boardFlag ?? join(here, 'boards', `${name}.json`);
  const isBoard = boardFlag !== null || (!existsSync(join(here, `${name}.html`)) && existsSync(boardFile));
  // Only storyboards have other shapes; the hand-built pages are tall.
  const [width, height] = SIZES[isBoard ? shape : 'tall'];
  await page.setViewportSize({ width, height });
  const shaped = isBoard && shape !== 'tall' ? `-${shape}` : '';
  if (isBoard) await page.addInitScript((board) => (window.BOARD = board), JSON.parse(readFileSync(boardFile, 'utf8')));
  await page.goto(
    `${pathToFileURL(join(here, `${isBoard ? 'board' : name}.html`))}?capture${clean ? '&captions=0' : ''}${set ? `&${set}` : ''}${shaped ? `&shape=${shape}` : ''}`,
  );
  await page.waitForFunction(() => window.__ready === true);
  const duration = await page.evaluate(() => window.__duration);
  if (isBoard)
    writeFileSync(join(out, `${name}.timeline.json`), JSON.stringify(await page.evaluate(() => window.__timeline)));
  if (still !== null) {
    for (const s of still.split(',')) {
      await page.evaluate((t) => window.__renderAt(t), Number(s));
      writeFileSync(join(out, `${name}${shaped}@${s}.png`), await page.screenshot({ type: 'png' }));
    }
    await page.close();
    continue;
  }
  const base = `${name}${shaped}${clean ? '-clean' : ''}`;
  const file = join(out, `${base}${set ? `-${set.split('=')[1]}` : ''}.mp4`);
  const cues = silent ? null : await page.evaluate(() => window.__sounds ?? null);
  const wav = file.replace(/\.mp4$/, '.wav');
  if (cues) writeFileSync(wav, soundTrack(cues, duration));
  const run = (ffArgs, stdin = 'ignore') => {
    const proc = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...ffArgs], { stdio: [stdin, 'inherit', 'inherit'] });
    proc.done = new Promise((res, rej) => proc.on('close', (c) => (c ? rej(new Error(`ffmpeg exited ${c}`)) : res())));
    return proc;
  };
  if (soundOnly) {
    await page.close();
    if (cues && !existsSync(file) && existsSync(join(out, `${base}.mp4`))) copyFileSync(join(out, `${base}.mp4`), file);
    if (!cues || !existsSync(file)) {
      console.log(`${name}: skipped (${cues ? 'no video yet' : 'no sound cues'})`);
      continue;
    }
    const tmp = join(out, `${name}.tmp.mp4`);
    // prettier-ignore
    await run(['-i', file, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
               '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp]).done;
    renameSync(tmp, file);
    rmSync(wav, { force: true });
    console.log(`${name}: ${cues.length} sound cues -> ${file}`);
    continue;
  }
  // prettier-ignore
  const ff = run(['-f', 'image2pipe', '-framerate', String(fps), '-i', '-', ...(cues ? ['-i', wav] : []),
                  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
                  ...(cues ? ['-c:a', 'aac', '-b:a', '192k'] : []), '-movflags', '+faststart', file], 'pipe');
  const frames = Math.round(duration * fps);
  for (let f = 0; f < frames; f++) {
    await page.evaluate((t) => window.__renderAt(t), f / fps);
    const png = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await ff.done;
  if (cues && !keepWav) rmSync(wav, { force: true });
  await page.close();
  console.log(`${name}: ${frames} frames -> ${file}`);
}
await browser.close();
