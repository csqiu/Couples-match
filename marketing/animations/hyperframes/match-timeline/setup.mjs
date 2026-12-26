// Fetches what the page needs and the repo does not keep: GSAP and the warm-up fonts,
// from npm, into vendor/ and assets/fonts/.   node setup.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FONTS = {
  'space-grotesk': [700],
  'ibm-plex-sans': [500],
  'bricolage-grotesque': [700],
  inter: [500],
  'young-serif': [400],
  karla: [500],
  unbounded: [700],
  'albert-sans': [500],
  'ibm-plex-mono': [600],
};
const tmp = mkdtempSync(join(tmpdir(), 'pw-hf-'));
const unpack = (pkg) => {
  const dir = join(tmp, pkg.replace(/[@/]/g, '_'));
  mkdirSync(dir);
  const tgz = execFileSync('npm', ['pack', pkg, '--silent', '--pack-destination', dir], { encoding: 'utf8' }).trim();
  execFileSync('tar', ['-xzf', join(dir, tgz), '-C', dir]);
  return join(dir, 'package');
};
mkdirSync('vendor', { recursive: true });
mkdirSync('assets/fonts', { recursive: true });
copyFileSync(join(unpack('gsap@3.15.0'), 'dist/gsap.min.js'), 'vendor/gsap.min.js');
for (const [name, weights] of Object.entries(FONTS)) {
  const dir = unpack(`@fontsource/${name}`);
  for (const w of weights)
    copyFileSync(join(dir, `files/${name}-latin-${w}-normal.woff2`), `assets/fonts/${name}-${w}.woff2`);
}
rmSync(tmp, { recursive: true });
console.log('Ready: vendor/gsap.min.js and assets/fonts/');
