// Seeded randomness so a run, a screenshot state and a headless simulation
// all draw the same fish from the same seed.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => Math.floor(lo + next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    // Weighted pick over [{w, ...}] rows; returns the row.
    weighted(rows) {
      let total = 0;
      for (const r of rows) total += Math.max(0, r.w);
      let roll = next() * total;
      for (const r of rows) { roll -= Math.max(0, r.w); if (roll <= 0) return r; }
      return rows[rows.length - 1];
    },
    shuffle(arr) {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const fmtKg = (kg) => (kg >= 10 ? kg.toFixed(1) : kg.toFixed(2)) + ' kg';
