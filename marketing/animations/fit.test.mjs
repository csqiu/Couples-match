// Run with: node --test marketing/animations/fit.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { align, cueText, estimate, find, fit, tokens } from './fit.mjs';

/** Words one after another, each 0.3 s long with 0.1 s between, starting at `at`. */
const say = (text, at = 1) =>
  text.split(' ').map((word, i) => ({ word, start: at + i * 0.4, end: at + i * 0.4 + 0.3 }));
const board = (more = {}) => ({
  name: 't',
  script: 'Start with two lists. Now combine them into 144 pairs. Go to getpairwise.app today.',
  scenes: [
    { scene: 'lists', from: 'Start with' },
    { scene: 'grid', from: 'Now combine', pins: { total: { after: '144', offset: 0.5 } } },
    { scene: 'ending', from: 'Go to', pins: { address: 'getpairwise.app' } },
  ],
  ...more,
});

test('tokens ignore case, punctuation and hyphens', () => {
  assert.deepEqual(tokens('Head-to-head: 10,000 ways!'), ['head', 'to', 'head', '10000', 'ways']);
  assert.equal(find(tokens('a b c b c'), 'B, c', 2), 3);
  assert.equal(find(tokens('a b c'), 'd'), -1);
});

test('align matches the script to what was heard', () => {
  const { match, extra } = align(tokens('one two three four'), tokens('one um two tree four'));
  assert.deepEqual(match, [0, 2, 3, 4]);
  assert.deepEqual(extra, [1]);
});

test('scenes start just before their sentence and pins land on their words', () => {
  const words = say('Start with two lists. Now combine them into 144 pairs. Go to getpairwise.app today.');
  const r = fit(board(), words);
  const [lists, grid, ending] = r.board.scenes;
  assert.equal(lists.at, 0);
  // The voice is moved so its first word starts at 0.65 s; "Now" is the 5th word.
  const now = 0.65 + 4 * 0.4;
  assert.equal(grid.at, Math.round((now - 0.25) * 100) / 100);
  assert.equal(grid.pins.total, Math.round((0.65 + 8 * 0.4 + 0.3 + 0.5) * 100) / 100);
  assert.equal(ending.pins.address, Math.round((0.65 + 12 * 0.4) * 100) / 100);
  assert.deepEqual(r.notes, []);
});

test('a number or address the transcriber split is joined again', () => {
  const words = say('Go to getpairwise .app today.');
  const r = fit(
    { name: 't', script: 'Go to getpairwise.app today.', scenes: [{ scene: 'ending', from: 'Go to' }] },
    words,
  );
  assert.deepEqual(r.notes, []);
});

test('a cut drops the end of the recording and shortens the clip', () => {
  const words = say('Start with two lists. Now combine them into 144 pairs. Go to getpairwise.app today.');
  const r = fit(board({ cut: { after: 'getpairwise.app' }, hold: 2 }), words);
  assert.equal(r.segments.length, 1);
  const lastWordEnd = 1 + 12 * 0.4 + 0.3;
  assert.ok(Math.abs(r.segments[0].b - (lastWordEnd + 0.3)) < 1e-9);
  assert.equal(r.board.duration, Math.round((0.65 + 12 * 0.4 + 0.3 + 2) * 100) / 100);
  assert.deepEqual(r.notes, []);
});

test('removing a repeated word closes the gap, and differences are reported', () => {
  const words = say('Start with with two lists. Now combine them into 144 pears. Go to getpairwise.app today.');
  const r = fit(board({ remove: [{ words: 'with', nth: 2 }] }), words);
  assert.equal(r.segments.length, 2);
  assert.ok(r.segments[1].out < r.segments[1].a, 'what follows the cut moves earlier');
  assert.match(r.notes.join('\n'), /"pairs" was heard as "pears"/);
  const kept = fit(board(), words);
  assert.match(kept.notes.join('\n'), /"with" is said twice in a row/);
});

test('words that are missing stop the run with a clear message', () => {
  assert.throws(
    () => fit(board({ cut: { after: 'goodbye' } }), say('Start with two lists.')),
    /does not contain the words "goodbye"/,
  );
  const bad = board();
  bad.scenes[1].from = 'Then combine';
  assert.throws(() => fit(bad, say(bad.script)), /Scene 2 \(grid\)/);
});

test('a draft guesses word times from the script and writes teleprompter cues', () => {
  const b = board({ cut: { after: 'getpairwise.app' } });
  const words = estimate(b.script, 150);
  assert.equal(words.length, 14);
  assert.ok(words[4].start - words[3].end > 0.45, 'a breath after the first sentence');
  const r = fit(b, words);
  assert.deepEqual(r.notes, []);
  assert.ok(r.board.scenes[1].at > 1 && r.board.scenes[2].at > r.board.scenes[1].at);
  assert.deepEqual(
    r.cues.map((c) => c.text),
    ['Start with two lists.', 'Now combine them into 144 pairs.', 'Go to getpairwise.app'],
  );
  assert.match(cueText(r.cues), /^0:00  lists\nStart with two lists\.\n\n0:0\d  grid\n/);
});
