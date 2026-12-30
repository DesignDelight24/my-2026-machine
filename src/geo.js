// Small geometry kit. Units are centimetres. x = back to front of the case, y = up, z = towards the glass side.
// Vertex: pos3 normal3 uv2 colour3 material4 (roughness, metal, pattern, light group) = 15 floats.
export const STRIDE = 15;
export const PAT = { plain: 0, fins: 1, mesh: 2, atlas: 3, led: 5, blade: 6, desk: 7, wall: 8, brushed: 9, braid: 10, glow: 11, blur: 12 };

export const mat = (c, rough = 0.5, metal = 0, pat = 0, group = 0) => ({ c, rough, metal, pat, group });
const lin = (h) => [16, 8, 0].map((s) => (((h >> s) & 255) / 255) ** 2.2);
export const hex = (h, ...a) => mat(lin(h), ...a);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Geo {
  constructor() { this.v = []; this.i = []; this.f = (p) => p; this.fn = (n) => n; }
  // Local frame: maps local (u,v,w) so that w points along `axis`, then moves to `o`.
  frame(o = [0, 0, 0], axis = 'z') {
    const m = { z: (p) => p, x: (p) => [p[2], p[1], -p[0]], y: (p) => [p[0], p[2], -p[1]], '-y': (p) => [p[0], -p[2], p[1]] }[axis];
    this.fn = m; this.f = (p) => { const q = m(p); return [q[0] + o[0], q[1] + o[1], q[2] + o[2]]; };
    return this;
  }
  vert(p, n, uv, m) {
    this.v.push(...this.f(p), ...norm(this.fn(n)), uv[0], uv[1], ...m.c, m.rough, m.metal, m.pat, m.group);
    return this.v.length / STRIDE - 1;
  }
  quad(a, b, c, d, m, uv = [0, 0, 1, 1]) {
    const n = cross(sub(b, a), sub(d, a));
    const k = [this.vert(a, n, [uv[0], uv[1]], m), this.vert(b, n, [uv[2], uv[1]], m), this.vert(c, n, [uv[2], uv[3]], m), this.vert(d, n, [uv[0], uv[3]], m)];
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    return this;
  }
  // Box with small chamfers, so every edge catches light. uv is in centimetres on each face.
  box(x0, y0, z0, x1, y1, z1, m, b = 0.12) {
    b = Math.min(b, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3);
    const lo = [x0, y0, z0], hi = [x1, y1, z1];
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, w = (ax + 2) % 3, p = (a, c) => { const r = []; r[ax] = s > 0 ? hi[ax] : lo[ax]; r[u] = a; r[w] = c; return r; };
      const n = [0, 0, 0]; n[ax] = s;
      const c = [[lo[u] + b, lo[w] + b], [hi[u] - b, lo[w] + b], [hi[u] - b, hi[w] - b], [lo[u] + b, hi[w] - b]];
      const k = c.map((q) => this.vert(p(...q), n, ax === 0 ? [q[0], q[1]] : ax === 1 ? [q[1], q[0]] : q, m));
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
    if (b > 0.02) for (let ax = 0; ax < 3; ax++) { // chamfer strips along each axis
      const u = (ax + 1) % 3, w = (ax + 2) % 3;
      for (const su of [-1, 1]) for (const sw of [-1, 1]) {
        const e = (t, onU) => { const r = []; r[ax] = t; const U = su > 0 ? hi[u] : lo[u], W = sw > 0 ? hi[w] : lo[w];
          r[u] = onU ? U : U - su * b; r[w] = onU ? W - sw * b : W; return r; };
        const n = [0, 0, 0]; n[u] = su; n[w] = sw; const a = lo[ax] + b, c = hi[ax] - b;
        const k = [e(a, 1), e(c, 1), e(c, 0), e(a, 0)].map((q, j) => this.vert(q, n, [j === 1 || j === 2 ? c - a : 0, 0], { ...m, pat: m.pat === PAT.fins ? PAT.plain : m.pat }));
        this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
      }
    }
    return this;
  }
  cyl(r, z0, z1, m, seg = 24, r2 = r, cap = m) {
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * 6.28319, b = ((s + 1) / seg) * 6.28319, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)];
      const k = [this.vert([A[0] * r, A[1] * r, z0], [...A, 0], [s / seg, 0], m), this.vert([B[0] * r, B[1] * r, z0], [...B, 0], [(s + 1) / seg, 0], m),
        this.vert([B[0] * r2, B[1] * r2, z1], [...B, 0], [(s + 1) / seg, 1], m), this.vert([A[0] * r2, A[1] * r2, z1], [...A, 0], [s / seg, 1], m)];
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
      if (cap) { const q = [this.vert([0, 0, z1], [0, 0, 1], [0, 0], cap), this.vert([A[0] * r2, A[1] * r2, z1], [0, 0, 1], [s / seg, 1], cap), this.vert([B[0] * r2, B[1] * r2, z1], [0, 0, 1], [(s + 1) / seg, 1], cap)]; this.i.push(...q); }
    }
    return this;
  }
  // Flat ring (r0..r1) at height z, uv.x runs around it, uv.y across it.
  ring(r0, r1, z, m, seg = 48, dir = 1) {
    for (let s = 0; s < seg; s++) {
      const P = (q, r) => { const a = (q / seg) * 6.28319; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
      const k = [[s, r0, 0], [s + 1, r0, 0], [s + 1, r1, 1], [s, r1, 1]].map(([q, r, v]) => this.vert(P(q, r), [0, 0, dir], [q / seg, v], m));
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
    return this;
  }
  torus(R, r, m, seg = 56, sd = 10) {
    const base = this.v.length / STRIDE;
    for (let s = 0; s <= seg; s++) for (let t = 0; t <= sd; t++) {
      const a = (s / seg) * 6.28319, b = (t / sd) * 6.28319, c = Math.cos(b);
      this.vert([Math.cos(a) * (R + r * c), Math.sin(a) * (R + r * c), r * Math.sin(b)], [Math.cos(a) * c, Math.sin(a) * c, Math.sin(b)], [s / seg, t / sd], m);
    }
    this.grid(base, seg, sd); return this;
  }
  grid(base, a, b) { for (let s = 0; s < a; s++) for (let t = 0; t < b; t++) { const k = base + s * (b + 1) + t; this.i.push(k, k + b + 1, k + b + 2, k, k + b + 2, k + 1); } }
  // Smooth tube through points (Catmull-Rom).
  tube(pts, r, m, seg = 28, sd = 8) {
    const P = (t) => { const n = pts.length - 1, f = Math.min(t * n, n - 1e-4), i = Math.floor(f), u = f - i, g = (k) => pts[Math.max(0, Math.min(n, k))];
      const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
      return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
    const base = this.v.length / STRIDE; let len = 0, last = P(0), ref = [0.3, 0.2, 1];
    for (let s = 0; s <= seg; s++) {
      const p = P(s / seg), T = norm(sub(P(Math.min(1, s / seg + 0.01)), P(Math.max(0, s / seg - 0.01)))), B = norm(cross(T, ref)), N = cross(B, T);
      ref = N; len += Math.hypot(...sub(p, last)); last = p;
      for (let t = 0; t <= sd; t++) { const a = (t / sd) * 6.28319, n = [0, 1, 2].map((k) => B[k] * Math.cos(a) + N[k] * Math.sin(a)); this.vert([0, 1, 2].map((k) => p[k] + n[k] * r), n, [t / sd, len], m); }
    }
    this.grid(base, seg, sd); return this;
  }
  // Swept fan blades from hub radius h to tip radius R.
  blades(n, h, R, m, pitch = 0.62, depth = 1.7) {
    for (let b = 0; b < n; b++) {
      const base = this.v.length / STRIDE, A = 7, W = 6, a0 = (b / n) * 6.28319, span = (6.28319 / n) * 0.86;
      const at = (i, j) => { const f = i / A, r = h + (R - h) * f, a = a0 + f * f * 0.55 + (j / W - 0.5) * span * (0.78 + 0.22 * f); return [Math.cos(a) * r, Math.sin(a) * r, (j / W - 0.5) * depth * (1 - f * (1 - pitch)) + 0.18 * Math.sin((j / W) * 3.14)]; };
      for (let i = 0; i <= A; i++) for (let j = 0; j <= W; j++) {
        const p = at(i, j), nn = cross(sub(at(i + 0.1, j), p), sub(at(i, j + 0.1), p));
        this.vert(p, nn, [Math.atan2(p[1], p[0]) / 6.28319, i / A], m);
      }
      this.grid(base, A, W);
    }
    return this;
  }
  data() { return { v: new Float32Array(this.v), i: new Uint32Array(this.i) }; }
}
