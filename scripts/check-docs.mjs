#!/usr/bin/env node
/**
 * Fails if a file path in the agent-facing docs no longer exists, so the
 * feature map can't quietly go stale after a rename or move.
 *
 * Checks every `backticked` token that looks like a path (has a "/" or a
 * source-file extension). A path counts as found if it exists relative to the
 * repo root or one of BASES (FEATURES.md writes web paths relative to
 * apps/web/src/, and names e2e specs and engine modules on their own).
 *
 * Usage: node scripts/check-docs.mjs
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DOCS = ['docs/FEATURES.md', 'docs/DECISIONS-SUMMARY.md', 'CLAUDE.md'];
const BASES = ['', 'apps/web/src/', 'apps/web/e2e/', 'packages/engine/src/', 'packages/engine/test/'];
const LOOKS_LIKE_PATH = /^[\w.@[\]-]+(\/[\w.@[\]-]*)*$/;
const FILE_EXT = /\.(ts|tsx|mjs|js|sql|md|json|yml|html)$/;

const missing = [];
let checked = 0;
for (const doc of DOCS) {
  const text = readFileSync(join(ROOT, doc), 'utf8');
  for (const [, token] of text.matchAll(/`([^`\s]+)`/g)) {
    if (!LOOKS_LIKE_PATH.test(token) || (!token.includes('/') && !FILE_EXT.test(token))) continue;
    if (token.startsWith('@') || token.includes('YYYY')) continue; // package names, name patterns
    checked++;
    if (!BASES.some((base) => existsSync(join(ROOT, base, token)))) missing.push(`${doc}: \`${token}\``);
  }
}

if (missing.length) {
  console.error(
    `✗ Paths in the docs that don't exist (moved or renamed? update the doc):\n${missing.map((m) => `  - ${m}`).join('\n')}`,
  );
  process.exit(1);
}
console.log(`✓ ${checked} doc paths OK`);
