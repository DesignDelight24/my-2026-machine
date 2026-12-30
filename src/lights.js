// Light patterns, the way the real PC shows them: 12 lights on the case fans, 8 on the cooler, 10 on each memory stick.
const TAU = 6.28319, hsv = (h, s, v) => [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))); });
const noise = (x) => { const i = Math.floor(x), f = x - i, h = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
const WHERE = [0.5, 0.62, 0.72, 0.86, 1.02, 1.12, 0, 0]; // where each light group sits on the colour wheel
// at(t seconds, p position 0..1 around the ring or up the stick, g light group) -> linear rgb
export const PATTERNS = {
  // colour travels through the case from back to front, as in the slow-motion clip; one part only holds a slice of it
  Rainbow: (t, p, g) => hsv((((0.16 * Math.sin(TAU * p) + WHERE[g] - t * 0.12) % 1) + 1) % 1, 1, 1),
  Aurora: (t, p, g) => mix([0.02, 0.9, 0.45], [0.35, 0.05, 1], 0.5 + 0.5 * Math.sin(TAU * p + t * 0.6 + g * 1.3)).map((v) => v * (0.45 + 0.75 * noise(p * 3 + t * 0.7 + g * 9))),
  Fire: (t, p, g) => { const n = noise(p * 5 + g * 17 + t * 3.2) * 0.6 + noise(p * 11 - t * 5) * 0.4; return [1.1 * (0.35 + n), 0.32 * n * n * 1.8, 0.02 * n]; },
  Ocean: (t, p, g) => mix([0, 0.1, 0.9], [0, 0.9, 0.85], 0.5 + 0.5 * Math.sin(TAU * p * 2 - t * 1.1 + g)),
  Comet: (t, p, g) => { const d = (((t * 0.55 + g * 0.11 - p) % 1) + 1) % 1, k = Math.exp(-d * 7); return mix([0, 0.01, 0.05], [0.25, 0.55, 1.2], k); },
  Breathing: (t) => [0.9, 0.12, 1].map((v) => v * (0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.3), 1.6))),
  Holidays: (t, p, g) => { const k = Math.floor(p * 8 + g + t * 0.9) % 2; return k ? [1, 0.02, 0.02] : [0.02, 0.8, 0.08]; },
};
export const N_LED = 24;
export const GROUPS = 8;
export class Lights {
  constructor() { this.px = new Uint8Array(N_LED * GROUPS * 4).fill(255); this.avg = Array.from({ length: GROUPS }, () => [0, 0, 0]); this.name = 'Rainbow'; this.prev = null; this.blend = 1; this.speed = 1; }
  set(name) { if (name !== this.name && PATTERNS[name]) { this.prev = this.name; this.name = name; this.blend = 0; } }
  // level[g] 0..1: how bright each group is this month; tint[g]: fixed colour, or null to follow the pattern
  tick(t, dt, level, tint) {
    this.blend = Math.min(1, this.blend + dt * 1.4);
    for (let g = 0; g < GROUPS; g++) { const a = [0, 0, 0];
      for (let k = 0; k < N_LED; k++) { const p = k / N_LED; let c = tint[g] || PATTERNS[this.name](t * this.speed, p, g); if (!tint[g] && this.blend < 1 && this.prev) c = mix(PATTERNS[this.prev](t * this.speed, p, g), c, this.blend);
        const q = (g * N_LED + k) * 4; for (let j = 0; j < 3; j++) { const v = Math.max(0, Math.min(1, c[j])) * level[g]; this.px[q + j] = v * 255; a[j] += v / N_LED; } }
      this.avg[g] = a; }
  }
}
