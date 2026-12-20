// A make-believe waveform for the time bar: LMS has no loudness data for a
// song, so the shape is drawn from the song's own name. The same song
// always gets the same shape; it is decoration, not the real sound.

/** A small, fast, seeded random number generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Heights (0.08 to 1) for `count` bars, shaped like a song: it rises at
 *  the start, has louder and quieter passages, and falls away at the end. */
export function waveform(seed: string, count: number): number[] {
  const next = rng(hash(seed || "kora"));
  // A few passages of different loudness, each a run of bars.
  const levels: number[] = [];
  while (levels.length < count) {
    const level = 0.45 + next() * 0.55;
    const run = 4 + Math.floor(next() * 10);
    for (let i = 0; i < run && levels.length < count; i++) levels.push(level);
  }
  const raw = levels.map((level) => level * (0.55 + next() * 0.45));
  return raw.map((_, i) => {
    // Smooth between neighbours, so it reads as sound and not as noise.
    const smooth = (raw[Math.max(0, i - 1)] + raw[i] * 2 + raw[Math.min(count - 1, i + 1)]) / 4;
    const fadeIn = Math.min(1, (i + 1) / 5);
    const fadeOut = Math.min(1, (count - i) / 7);
    return Math.max(0.08, Math.min(1, smooth * fadeIn * fadeOut));
  });
}
