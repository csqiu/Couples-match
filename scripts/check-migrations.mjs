#!/usr/bin/env node
/**
 * Checks supabase/migrations for the mistakes that have bitten this repo:
 *
 * 1. Names follow YYYYMMDDNNNNNN_name.sql (date + 6-digit sequence number).
 * 2. Sequence numbers go up by exactly one, with no repeats or gaps.
 *    (Two parallel sessions once both took 18; see KNOWN_DUPLICATES.)
 *
 * With --base <git ref> (CI passes origin/main), it also checks this branch
 * against that ref:
 *
 * 3. No migration that already exists on the base was edited, renamed or deleted.
 *    Applied migrations are never changed; write a new one instead.
 * 4. Every new migration sorts after the base's newest one, so it runs last.
 *    If this fails, main got a new migration while you worked: merge main,
 *    then renumber yours.
 *
 * Usage: node scripts/check-migrations.mjs [--base origin/main]
 */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'supabase/migrations';
const ROOT = join(import.meta.dirname, '..');
const NAME = /^(\d{8})(\d{6})_[a-z0-9_]+\.sql$/;

// Already applied in production, so they can't be renamed. Don't add to this list.
const KNOWN_DUPLICATES = new Set(['20261130000018_removed_pairs_list_setting.sql', '20261201000018_attestations.sql']);

const errors = [];
const files = readdirSync(join(ROOT, DIR))
  .filter((f) => f.endsWith('.sql'))
  .sort();

let prev = null;
for (const f of files) {
  const m = NAME.exec(f);
  if (!m) {
    errors.push(`${f}: name must look like YYYYMMDDNNNNNN_lower_snake_name.sql`);
    continue;
  }
  const seq = Number(m[2]);
  if (prev) {
    const dupAllowed = seq === prev.seq && KNOWN_DUPLICATES.has(f) && KNOWN_DUPLICATES.has(prev.file);
    if (seq !== prev.seq + 1 && !dupAllowed) {
      errors.push(
        seq === prev.seq
          ? `${f}: sequence number ${seq} is already used by ${prev.file}. Use ${maxSeq(files) + 1}.`
          : `${f}: sequence number should be ${prev.seq + 1} (follows ${prev.file}), not ${seq}.`,
      );
    }
  }
  prev = { file: f, seq };
}

const baseIdx = process.argv.indexOf('--base');
if (baseIdx !== -1) {
  const base = process.argv[baseIdx + 1];
  if (!base) {
    errors.push('--base needs a git ref, e.g. --base origin/main');
  } else {
    const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
    const mergeBase = git('merge-base', base, 'HEAD');
    const baseFiles = git('ls-tree', '--name-only', `${base}:${DIR}`)
      .split('\n')
      .filter((f) => f.endsWith('.sql'))
      .sort();
    const newestOnBase = baseFiles.at(-1);
    // Compare against the merge base so changes that landed on main meanwhile don't count as ours.
    for (const line of git('diff', '--name-status', '--no-renames', mergeBase, 'HEAD', '--', DIR)
      .split('\n')
      .filter(Boolean)) {
      const [status, path] = line.split('\t');
      const f = path.slice(DIR.length + 1);
      if (status !== 'A') {
        errors.push(
          `${f}: already on ${base}, so it may be applied in production. Don't edit or delete it; add a new migration.`,
        );
      } else if (newestOnBase && f <= newestOnBase) {
        errors.push(
          `${f}: new, but sorts before ${newestOnBase} on ${base}. Merge ${base} and renumber it to come last.`,
        );
      }
    }
  }
}

if (errors.length) {
  console.error(`✗ Migration check failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  process.exit(1);
}
console.log(
  `✓ ${files.length} migrations OK${baseIdx !== -1 ? ` (checked against ${process.argv[baseIdx + 1]})` : ''}`,
);

function maxSeq(list) {
  return Math.max(...list.map((f) => Number(NAME.exec(f)?.[2] ?? 0)));
}
