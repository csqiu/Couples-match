// Draws favicon.ico and apple-icon.png from src/app/icon.svg. Run after changing the mark:
//   node scripts/make-icons.mjs
// Next serves all three from src/app/ and adds the <link> tags itself.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const app = new URL('../src/app/', import.meta.url);
const svg = await readFile(new URL('icon.svg', app), 'utf8');
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage({ colorScheme: 'light' });

/** The mark at `size` px. `pad` is the margin on each side; `bg` fills the square (none = see-through). */
async function draw(size, { pad = 0, bg } = {}) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0;background:${bg ?? 'transparent'}">` +
      `<img src="${dataUrl}" style="display:block;box-sizing:border-box;width:${size}px;height:${size}px;padding:${pad}px">`,
  );
  return page.screenshot({ omitBackground: !bg });
}

// iOS home screen: no see-through corners, so the mark sits on the page background.
await writeFile(new URL('apple-icon.png', app), await draw(180, { pad: 26, bg: '#f4f5f0' }));

// favicon.ico for browsers and crawlers that ask for it by name: PNGs in an ICO wrapper.
const sizes = [16, 32, 48];
const pngs = [];
for (const size of sizes) pngs.push(await draw(size));
await browser.close();

const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(size, at);
  header.writeUInt8(size, at + 1);
  header.writeUInt16LE(1, at + 4); // colour planes
  header.writeUInt16LE(32, at + 6); // bits per pixel
  header.writeUInt32LE(pngs[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += pngs[i].length;
});
await writeFile(new URL('favicon.ico', app), Buffer.concat([header, ...pngs]));
