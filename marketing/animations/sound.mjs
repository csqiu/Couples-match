// Makes the sound track for an animation from its list of cues (window.__sounds on the
// page). Every sound is synthesized here, so there are no audio files and nothing to license.
// A cue is { t, s, f, v, pan, ... }: time in seconds, sound name, pitch in Hz, volume 0..1,
// pan -1 (left) to 1 (right).
const RATE = 48000;

/** Seeded noise, so the same cues always give the same track. */
function noise(seed) {
  let s = seed | 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

// Each voice returns a mono Float32Array.
const VOICES = {
  /** A soft mallet note: a sine with two quieter overtones that die away faster. */
  note({ f = 440, tau = 0.3 }) {
    const out = new Float32Array(Math.ceil(RATE * Math.min(2.5, tau * 7)));
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      const attack = Math.min(1, t / 0.004);
      const w = 2 * Math.PI * f * t;
      out[i] =
        attack *
        (Math.sin(w) * Math.exp(-t / tau) +
          0.28 * Math.sin(2 * w) * Math.exp(-t / (tau * 0.35)) +
          0.1 * Math.sin(4 * w) * Math.exp(-t / (tau * 0.12)));
    }
    return out;
  },
  /** A round "pop": the pitch drops quickly as it fades. */
  pop({ f = 420 }) {
    const out = new Float32Array(Math.ceil(RATE * 0.3));
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      phase += (2 * Math.PI * f * (1 + 0.6 * Math.exp(-t / 0.018))) / RATE;
      out[i] = Math.min(1, t / 0.002) * Math.sin(phase) * Math.exp(-t / 0.045);
    }
    return out;
  },
  /** A tiny, dry tick. */
  tick({ f = 1200 }, rnd) {
    const out = new Float32Array(Math.ceil(RATE * 0.08));
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      out[i] = 1.5 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.011) + 0.5 * rnd() * Math.exp(-t / 0.0025);
    }
    return out;
  },
  /** Something small and wooden landing. */
  wood({ f = 400 }, rnd) {
    const out = new Float32Array(Math.ceil(RATE * 0.12));
    let lp = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      lp += 0.25 * (rnd() - lp);
      out[i] = 0.8 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.02) + 0.9 * lp * Math.exp(-t / 0.006);
    }
    return out;
  },
  /** A low, soft thump. */
  thud({ f = 70 }) {
    const out = new Float32Array(Math.ceil(RATE * 0.5));
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      phase += (2 * Math.PI * f * (1 + 1.2 * Math.exp(-t / 0.03))) / RATE;
      out[i] = Math.min(1, t / 0.003) * Math.sin(phase) * Math.exp(-t / 0.09);
    }
    return out;
  },
  /** A soft tone that slides from f to f2, like something sinking. */
  slide({ f = 500, f2 = 70, dur = 0.7 }) {
    const out = new Float32Array(Math.ceil(RATE * dur));
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const u = i / out.length;
      phase += (2 * Math.PI * f * Math.pow(f2 / f, u)) / RATE;
      out[i] = Math.sin(phase) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.6)), 1.2);
    }
    return out;
  },
  /** Air moving: noise through a band-pass filter that sweeps from f to f2. */
  whoosh({ f = 400, f2 = 1600, dur = 0.5 }, rnd) {
    const out = new Float32Array(Math.ceil(RATE * dur));
    let low = 0;
    let band = 0;
    for (let i = 0; i < out.length; i++) {
      const u = i / out.length;
      const fc = f * Math.pow(f2 / f, u);
      const k = 2 * Math.sin((Math.PI * fc) / RATE);
      const high = rnd() - low - 0.9 * band;
      band += k * high;
      low += k * band;
      out[i] = 3 * band * Math.pow(Math.sin(Math.PI * u), 1.5);
    }
    return out;
  },
};

/** A small, short room so the sounds sit together. */
function room(x) {
  const out = new Float32Array(x.length);
  const combs = [1557, 1617, 1491, 1422].map((n) => ({ buf: new Float32Array(n), i: 0, lp: 0 }));
  const alls = [225, 556].map((n) => ({ buf: new Float32Array(n), i: 0 }));
  for (let n = 0; n < x.length; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.lp = y * 0.6 + c.lp * 0.4;
      c.buf[c.i] = x[n] + c.lp * 0.72;
      c.i = (c.i + 1) % c.buf.length;
      s += y;
    }
    s *= 0.25;
    for (const a of alls) {
      const y = a.buf[a.i];
      a.buf[a.i] = s + y * 0.5;
      a.i = (a.i + 1) % a.buf.length;
      s = y - s * 0.5;
    }
    out[n] = s;
  }
  return out;
}

/** Mixes the cues into a 16-bit stereo WAV file of the given length. */
export function soundTrack(cues, duration) {
  const length = Math.ceil(duration * RATE);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const rnd = noise(20261208);
  for (const cue of cues) {
    const voice = VOICES[cue.s];
    if (!voice) throw new Error(`Unknown sound "${cue.s}"`);
    const mono = voice(cue, rnd);
    const angle = ((Math.max(-1, Math.min(1, cue.pan ?? 0)) + 1) * Math.PI) / 4;
    const gl = Math.cos(angle) * (cue.v ?? 0.5);
    const gr = Math.sin(angle) * (cue.v ?? 0.5);
    const start = Math.round(cue.t * RATE);
    for (let i = 0; i < mono.length && start + i < length; i++) {
      if (start + i < 0) continue;
      left[start + i] += mono[i] * gl;
      right[start + i] += mono[i] * gr;
    }
  }
  const mid = new Float32Array(length);
  for (let i = 0; i < length; i++) mid[i] = (left[i] + right[i]) / 2;
  const wet = room(mid);
  let peak = 0;
  for (let i = 0; i < length; i++) {
    left[i] += wet[i] * 0.16;
    right[i] += wet[i] * 0.16;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  // Keep it quiet: the loudest moment sits around -9 dB, with a short fade at the end.
  const gain = peak > 0 ? Math.min(1, 0.35 / peak) : 1;
  const fade = RATE * 0.25;
  const wav = Buffer.alloc(44 + length * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + length * 4, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(length * 4, 40);
  const sample = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
  for (let i = 0; i < length; i++) {
    const g = gain * Math.min(1, (length - i) / fade);
    wav.writeInt16LE(sample(left[i] * g), 44 + i * 4);
    wav.writeInt16LE(sample(right[i] * g), 46 + i * 4);
  }
  return wav;
}
