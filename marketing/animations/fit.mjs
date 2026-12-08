// Fits a storyboard to a voice recording: lines the script up with the words that were
// actually said, decides which parts of the recording to keep, and turns the storyboard's
// word pins into seconds. Pure functions, no files; make.mjs does the reading and writing.

/** A word as compared: lower case, no punctuation. "10,000" and "10000" are the same. */
export const norm = (word) => word.toLowerCase().replace(/[^a-z0-9]/g, '');
/** The comparable words of a text. Hyphens and dashes split words. */
/** Teleprompter text for the review page: a time and label line, then the words under it. */
export const cueText = (cues) =>
  cues
    .map((c) => `${Math.floor(c.t / 60)}:${String(Math.floor(c.t % 60)).padStart(2, '0')}  ${c.label}\n${c.text}`)
    .join('\n\n');
export const tokens = (text) => text.replace(/[-–—]/g, ' ').split(/\s+/).map(norm).filter(Boolean);

/** Index of the first place `phrase` appears in `list` at or after `from`, or -1. */
export function find(list, phrase, from = 0) {
  const want = tokens(phrase);
  if (!want.length) return -1;
  for (let i = from; i + want.length <= list.length; i++) if (want.every((w, k) => list[i + k] === w)) return i;
  return -1;
}

/**
 * Lines up two word lists. Returns, for each word of `script`, the index of the matching
 * word in `heard` or -1, and the indexes of heard words that match nothing in the script.
 */
export function align(script, heard) {
  const n = script.length;
  const m = heard.length;
  const cost = (a, b) => (a === b ? 0 : a[0] === b[0] ? 1.2 : 1.6);
  const d = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = 1; i <= n; i++) d[i][0] = i;
  for (let j = 1; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      d[i][j] = Math.min(d[i - 1][j - 1] + cost(script[i - 1], heard[j - 1]), d[i - 1][j] + 1, d[i][j - 1] + 1);
  const match = new Array(n).fill(-1);
  const used = new Array(m).fill(false);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (d[i][j] === d[i - 1][j - 1] + cost(script[i - 1], heard[j - 1])) {
      match[i - 1] = j - 1;
      used[j - 1] = true;
      i--;
      j--;
    } else if (d[i][j] === d[i - 1][j] + 1) i--;
    else j--;
  }
  return { match, extra: used.map((u, k) => (u ? -1 : k)).filter((k) => k >= 0) };
}

/**
 * Guesses when each word of a script would be said, for a draft made before any recording:
 * `wpm` words a minute, a breath after each sentence and a short one after a comma.
 * Returns the same shape a transcript has: [{ start, end, word }].
 */
export function estimate(script, wpm = 215) {
  const each = 60 / wpm;
  let t = 1;
  return script
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      // Long words take a little longer than short ones.
      const dur = each * (0.7 + 0.3 * Math.min(norm(word).length / 5, 2));
      const w = { start: t, end: t + dur * 0.85, word };
      t += dur + (/[.?!]["')]*$/.test(word) ? 0.45 : /[,;:]$/.test(word) ? 0.18 : 0);
      return w;
    });
}

const PAD = 0.15; // seconds of recording kept before the first word and around a cut
const TAIL = 0.3; // seconds kept after the last word
const JOIN = 0.12; // pause left where words are taken out of the middle

/**
 * board: the storyboard. words: [{ start, end, word }] from the recording.
 * Returns { board (with seconds in place of words), segments (the parts of the recording
 * to keep, in recording time), offset (where the first segment starts in the clip),
 * phrases (stretches of speech, in recording time), notes (things a person should check) }.
 */
export function fit(board, words) {
  const notes = [];
  // One entry per comparable word; a transcript word like "head-to-head" becomes three.
  // The transcriber splits "10,000" and "getpairwise.app" at the comma and the dot; join them again.
  const whole = [];
  for (const w of words) {
    if (/^[.,][a-z0-9]/i.test(w.word) && whole.length) {
      const last = whole[whole.length - 1];
      last.word += w.word;
      last.end = w.end;
    } else whole.push({ ...w });
  }
  const heard = whole.flatMap((w) => tokens(w.word).map((t) => ({ t, start: w.start, end: w.end })));
  const heardTokens = heard.map((h) => h.t);
  const drop = new Array(heard.length).fill(false);
  const need = (at, what) => {
    if (at < 0) throw new Error(`The recording does not contain the words "${what}".`);
    return at;
  };

  // What to leave out of the recording.
  const cut = board.cut || {};
  if (cut.after) {
    const at = need(find(heardTokens, cut.after), cut.after) + tokens(cut.after).length;
    for (let k = at; k < heard.length; k++) drop[k] = true;
  }
  if (cut.before) {
    const at = need(find(heardTokens, cut.before), cut.before);
    for (let k = 0; k < at; k++) drop[k] = true;
  }
  for (const item of board.remove || []) {
    const phrase = typeof item === 'string' ? item : item.words;
    let at = -1;
    for (let nth = 0; nth < ((typeof item === 'object' && item.nth) || 1); nth++)
      at = need(find(heardTokens, phrase, at + 1), phrase);
    for (let k = at; k < at + tokens(phrase).length; k++) drop[k] = true;
  }
  const kept = heard.filter((_, k) => !drop[k]);
  if (!kept.length) throw new Error('Nothing of the recording is left after the cuts.');

  // The parts of the recording to keep, and where each lands in the clip.
  const segments = [];
  heard.forEach((h, k) => {
    if (drop[k]) return;
    const last = segments[segments.length - 1];
    if (last && !drop[k - 1]) last.b = h.end;
    else segments.push({ a: h.start, b: h.end });
  });
  segments.forEach((s, k) => {
    // A cut lands in the pause before a word, not on the word.
    const prevEnd = k ? segments[k - 1].b : -Infinity;
    s.a = Math.max(s.a - PAD, (s.a + prevEnd) / 2, 0);
    s.b += k === segments.length - 1 ? TAIL : JOIN;
  });
  const lead = board.lead ?? 0.65;
  const offset = Math.max(0, lead - PAD);
  let at = offset;
  segments.forEach((s) => {
    s.out = at;
    at += s.b - s.a;
  });
  const voiceEnd = at - TAIL;
  /** Clip time of a moment in the recording. */
  const toClip = (v) => {
    const s = segments.findLast((x) => v >= x.a) || segments[0];
    return s.out + Math.min(Math.max(v - s.a, 0), s.b - s.a);
  };

  // Script against what was said.
  const script = tokens(board.script || '');
  if (!script.length) throw new Error('The storyboard has no "script".');
  const keptTokens = kept.map((h) => h.t);
  const { match, extra } = align(script, keptTokens);
  const scriptWords = (board.script || '')
    .replace(/[-–—]/g, ' ')
    .split(/\s+/)
    .filter((w) => norm(w));
  // Words the storyboard cuts on purpose are not reported as missing.
  const cutFrom = cut.after ? find(script, cut.after) + tokens(cut.after).length : script.length;
  const cutTo = cut.before ? find(script, cut.before) : 0;
  const plain = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const missed = match
    .map((j, i) => (j < 0 && i >= cutTo && (cutFrom <= 0 || i < cutFrom) ? plain(scriptWords[i]) : null))
    .filter(Boolean);
  const changed = match
    .map((j, i) =>
      j >= 0 && keptTokens[j] !== script[i] ? `"${plain(scriptWords[i])}" was heard as "${keptTokens[j]}"` : null,
    )
    .filter(Boolean);
  if (missed.length) notes.push(`In the script but not heard: ${missed.join(', ')}`);
  if (changed.length) notes.push(`Heard differently: ${changed.join('; ')}`);
  if (extra.length) notes.push(`Heard but not in the script: ${extra.map((j) => keptTokens[j]).join(', ')}`);
  for (let k = 1; k < kept.length; k++)
    if (kept[k].t === kept[k - 1].t && kept[k].start !== kept[k - 1].start)
      notes.push(`"${kept[k].t}" is said twice in a row at ${kept[k].start.toFixed(1)} s of the recording.`);

  /** Start and end, in clip time, of script word i. Unheard words sit between their neighbours. */
  const timeOf = (i) => {
    if (match[i] >= 0) return { start: toClip(kept[match[i]].start), end: toClip(kept[match[i]].end) };
    let a = i;
    let b = i;
    while (a >= 0 && match[a] < 0) a--;
    while (b < script.length && match[b] < 0) b++;
    const before = a >= 0 ? toClip(kept[match[a]].end) : offset;
    const after = b < script.length ? toClip(kept[match[b]].start) : voiceEnd;
    const t = before + ((after - before) * (i - a)) / (b - a);
    return { start: t, end: t };
  };
  const round = (t) => Math.round(t * 100) / 100;
  const phraseTime = (phrase, from, edge) => {
    const i = find(script, phrase, from);
    if (i < 0)
      throw new Error(`The script does not contain the words "${phrase}"${from ? ' after the scene starts' : ''}.`);
    return edge === 'end' ? timeOf(i + tokens(phrase).length - 1).end : timeOf(i).start;
  };

  // Scenes start a little before their sentence; pins land on their words.
  const before = board.before ?? 0.25;
  let pos = 0;
  const starts = [];
  const scenes = board.scenes.map((S, k) => {
    const out = { ...S };
    if (typeof S.from === 'string') {
      const i = find(script, S.from, pos);
      if (i < 0)
        throw new Error(`Scene ${k + 1} (${S.scene}): the script does not contain "${S.from}" after scene ${k}.`);
      pos = i;
      starts.push({ i, label: S.label ?? S.scene });
      if (typeof S.at !== 'number') out.at = k === 0 ? 0 : round(Math.max(0, timeOf(i).start - before));
    }
    if (S.pins) {
      out.pins = {};
      for (const name in S.pins) {
        const pin = S.pins[name];
        if (typeof pin === 'number') out.pins[name] = pin;
        else if (typeof pin === 'string') out.pins[name] = round(phraseTime(pin, pos, 'start'));
        else
          out.pins[name] = round(phraseTime(pin.on ?? pin.after, pos, pin.after ? 'end' : 'start') + (pin.offset || 0));
      }
    }
    return out;
  });

  // Stretches of speech, for levelling the voice phrase by phrase.
  const phrases = [];
  heard.forEach((h, k) => {
    if (drop[k]) return;
    const last = phrases[phrases.length - 1];
    if (last && !drop[k - 1] && h.start - last[1] < 0.3) last[1] = h.end;
    else phrases.push([h.start, h.end]);
  });
  // Pauses long enough to sample the room noise from.
  const quiet = [];
  heard.forEach((h, k) => {
    const prev = k ? heard[k - 1].end : 0;
    if (h.start - prev > 0.5) quiet.push([prev + 0.15, h.start - 0.15]);
  });

  // Teleprompter cues: the words of each scene, and the second its first word is said.
  const cues = starts
    .filter((c) => c.i < cutFrom || cutFrom <= 0)
    .map((c, k, list) => {
      const end = Math.min(k + 1 < list.length ? list[k + 1].i : script.length, cutFrom > 0 ? cutFrom : script.length);
      return { t: timeOf(c.i).start, label: c.label, text: scriptWords.slice(c.i, end).join(' ') };
    });
  if (cues.length && starts[0].i > cutTo)
    cues[0].text = `${scriptWords.slice(cutTo, starts[0].i).join(' ')} ${cues[0].text}`.trim();

  return {
    cues,
    board: { ...board, scenes, duration: board.duration ?? round(voiceEnd + (board.hold ?? 3)) },
    segments: segments.map((s) => ({ a: s.a, b: s.b, out: s.out })),
    offset,
    voiceEnd: round(voiceEnd),
    phrases,
    quiet,
    notes,
  };
}
