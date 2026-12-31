// Made by tools/build.mjs from src/. Edit the files there.
const _geo = (() => {
// Small geometry kit. Units are centimetres. x = back to front of the case, y = up, z = towards the glass side.
// Vertex: pos3 normal3 uv2 colour3 material4 (roughness, metal, pattern, light group) = 15 floats.
const STRIDE = 15;
const PAT = { plain: 0, fins: 1, mesh: 2, atlas: 3, led: 5, blade: 6, desk: 7, wall: 8, brushed: 9, braid: 10, glow: 11, blur: 12 };

const mat = (c, rough = 0.5, metal = 0, pat = 0, group = 0) => ({ c, rough, metal, pat, group });
const lin = (h) => [16, 8, 0].map((s) => (((h >> s) & 255) / 255) ** 2.2);
const hex = (h, ...a) => mat(lin(h), ...a);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

class Geo {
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

return { STRIDE, PAT, mat, hex, Geo };
})();
const _model = (() => {
// The PC, measured by eye from photos and video of the real one. Simplified, not to scale in every detail.
const { Geo, PAT, hex } = _geo;

const M = {
  steel: hex(0x24272d, 0.55, 0.3), dark: hex(0x15171b, 0.5, 0.2), black: hex(0x0b0c0e, 0.42, 0.1), rubber: hex(0x0a0a0b, 0.85),
  mesh: hex(0x1a1c20, 0.6, 0.3, PAT.mesh), alu: hex(0x9aa1ab, 0.36, 0.9, PAT.brushed), fins: hex(0xa9afb8, 0.34, 0.85, PAT.fins), gun: hex(0x3a3e46, 0.42, 0.7, PAT.brushed),
  chrome: hex(0xd6dae0, 0.16, 1), copper: hex(0xc8794a, 0.28, 1), gold: hex(0xd9a441, 0.3, 1), pcb: hex(0x0d1013, 0.55, 0.05), slot: hex(0x17191d, 0.45),
  grey: hex(0x5d636d, 0.4, 0.6, PAT.brushed), braid: hex(0x1a1b1f, 0.7, 0, PAT.braid), white: hex(0xcfd4dc, 0.5), blade: hex(0xb9bfca, 0.4, 0, PAT.blade), frost: hex(0xd5dae4, 0.35),
};
const led = (g) => ({ ...hex(0xffffff, 0.3, 0, PAT.led, g) });
const tex = (g = 0, rough = 0.5, metal = 0) => ({ c: [1, 1, 1], rough, metal, pat: PAT.atlas, group: g });

// Atlas regions in uv (see atlas.js): [u0, v0, u1, v1], v runs up.
const inset = (o) => { for (const k in o) { const e = 0.0015; o[k] = [o[k][0] + e, o[k][1] + e, o[k][2] - e, o[k][3] - e]; } return o; };
const ATLAS = inset({ board: [0, 0, 0.5, 1], card1: [0.5, 0.875, 1, 1], card2: [0.5, 0.75, 1, 0.875], gpcb: [0.5, 0.5, 1, 0.75], psu: [0.5, 0.375, 0.75, 0.5], drive: [0.75, 0.375, 1, 0.5], cpu: [0.5, 0.25, 0.625, 0.375], back: [0.5, 0, 1, 0.25] });

function fan(size, R, hub, group, n = 7, square = true) {
  const f = new Geo(), b = new Geo(), d = new Geo(), t = 1.25, S = size / 2;
  // frame: outer square or circle to an inner circle, front and back faces plus walls
  const seg = 48, m = square ? M.dark : M.black;
  const O = (a) => { const c = Math.cos(a), s = Math.sin(a); if (!square) return [c * S, s * S]; const k = Math.min(S / Math.max(Math.abs(c), Math.abs(s)), S * 1.3); return [c * k, s * k]; };
  for (let q = 0; q < seg; q++) {
    const a = (q / seg) * 6.28319, c = ((q + 1) / seg) * 6.28319, o0 = O(a), o1 = O(c), i0 = [Math.cos(a) * R, Math.sin(a) * R], i1 = [Math.cos(c) * R, Math.sin(c) * R];
    f.quad([...i0, t], [...o0, t], [...o1, t], [...i1, t], m).quad([...i1, -t], [...o1, -t], [...o0, -t], [...i0, -t], m)
      .quad([...o0, -t], [...o1, -t], [...o1, t], [...o0, t], m).quad([...i1, -t], [...i0, -t], [...i0, t], [...i1, t], m);
  }
  for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.5; f.tube([[Math.cos(a) * hub, Math.sin(a) * hub, -t], [Math.cos(a) * R, Math.sin(a) * R, -t]], 0.22, m, 2, 6); }
  f.torus(hub * 1.04, hub * 0.13, led(group));
  b.cyl(hub * 0.92, -1, 0.95, M.black, 32).blades(n, hub * 0.98, R * 0.965, { ...M.blade, group });
  d.ring(hub * 0.98, R * 0.965, 0.1, { ...M.blade, pat: PAT.blur, group: group + n / 100 }, 64); // spinning fan: a soft glowing disc
  return { frame: f, blades: b, blur: d };
}

const place = (g, [x, y, z], axis) => { const o = new Geo(); o.frame([x, y, z], axis); const d = g.v, n = d.length / 15; for (let k = 0; k < n; k++) { const j = k * 15; o.v.push(...o.f([d[j], d[j + 1], d[j + 2]]), ...o.fn([d[j + 3], d[j + 4], d[j + 5]])); for (let q = 6; q < 15; q++) o.v.push(d[j + q]); } o.i = g.i.slice(); return o; };

function buildModel() {
  const parts = [];
  const add = (id, geo, o = {}) => { parts.push({ id, geo, from: [0, 0, 34], occ: [], box: null, ...o }); return parts[parts.length - 1]; };

  // ---------- case (always there)
  const c = new Geo();
  c.box(0, 45.6, -10, 40, 46.6, 10.4, M.steel, 0.25);                    // top
  c.box(0, 2.4, -10, 40, 3.2, 10.4, M.steel, 0.2);                       // bottom
  c.box(0, 3.2, -10, 40, 45.6, -9.4, M.steel, 0.1);                      // far side panel
  c.box(1, 11.4, -8.6, 29.4, 45.6, -8.1, M.steel, 0.05).box(29.4, 11.4, -8.6, 31.6, 20, -8.1, M.steel, 0.05).box(29.4, 24, -8.6, 31.6, 31, -8.1, M.steel, 0.05).box(29.4, 36, -8.6, 31.6, 45.6, -8.1, M.steel, 0.05).box(31.6, 11.4, -8.6, 39, 45.6, -8.1, M.steel, 0.05); // tray with cable holes
  c.box(1, 11, -8.1, 26.5, 11.6, 9.8, M.steel, 0.08).box(29, 11, -8.1, 35.6, 11.6, 9.8, M.steel, 0.08).box(26.5, 11, -8.1, 29, 11.6, 4, M.steel, 0.05); // shroud top
  c.quad([0.6, 3.2, 9.9], [39.4, 3.2, 9.9], [39.4, 11.4, 9.9], [0.6, 11.4, 9.9], M.mesh, [0, 0, 38.8, 8.2]);           // shroud mesh
  c.box(0, 2.6, 9.6, 40, 3.5, 10.6, M.steel, 0.15).box(0, 11.1, 9.4, 40, 11.9, 10.6, M.steel, 0.15).box(0, 45.2, 9.6, 40, 46.6, 10.6, M.steel, 0.15);
  c.box(0, 3, 9.4, 1.1, 46, 10.6, M.steel, 0.15).box(38.7, 3, 9.2, 40.2, 46, 10.6, M.steel, 0.15).box(38.9, 3, -10, 40.2, 46, -8.9, M.steel, 0.15); // pillars
  c.box(38.9, 44.7, -10, 40.2, 46.6, 10.6, M.steel, 0.15).box(38.9, 2.4, -10, 40.2, 4.4, 10.6, M.steel, 0.15);
  c.frame([40, 0, 0], 'x').quad([-10.2, 4.2, 0], [10, 4.2, 0], [10, 45, 0], [-10.2, 45, 0], { ...M.mesh, c: [0.012, 0.013, 0.016] }, [0, 0, 20.2, 40.8]).frame(); // front mesh
  // back wall with fan hole, card openings
  c.box(0, 3.2, -10, 0.6, 12, 10, M.steel, 0.05).box(0, 12, -10, 0.6, 26, -6.6, M.steel, 0.05).box(0, 12, 6.4, 0.6, 45.6, 10, M.steel, 0.05).box(0, 39.4, -10, 0.6, 45.6, 6.4, M.steel, 0.05).box(0, 26, -10, 0.6, 39.4, -6.2, M.steel, 0.05);
  for (let k = 0; k < 7; k++) c.box(0, 12.2 + k * 2, -6.6, 0.5, 13.9 + k * 2, 6.4, M.gun, 0.05);
  for (const x of [3, 34]) c.box(x, 0, -9, x + 3.4, 2.5, 9.4, M.black, 0.3);
  c.frame([37.5, 46.6, 6.6], 'y').cyl(0.75, 0, 0.18, M.black, 28).frame();
  add('case', c, { always: true, occ: [[0, 45.4, -10, 40, 46.6, 10.6], [0, 2.4, -10, 40, 3.2, 10.6], [0, 3, -10, 40, 46, -9.2], [1, 11, -8.8, 29.4, 46, -8.0], [31.6, 11, -8.8, 39, 46, -8.0], [1, 11, -8.1, 26.5, 11.7, 9.8], [29, 11, -8.1, 35.6, 11.7, 9.8], [0, 3, -10, 0.7, 26, 10], [0, 39.4, -10, 0.7, 46, 10]] });

  // ---------- January: power button
  const pb = new Geo(); pb.frame([37.5, 46.75, 6.6], 'y').torus(0.62, 0.1, led(7), 32, 8).cyl(0.5, 0, 0.12, M.gun, 24);
  add('power', pb, { from: [0, 14, 0], box: [36.6, 46.6, 5.7, 38.4, 47.1, 7.5] });

  // ---------- March: board
  const b = new Geo(), Z = -7.3; // board surface
  b.box(4, 13.6, -7.55, 28.4, 44.1, Z - 0.02, M.pcb, 0.04);
  b.quad([4, 13.6, Z], [28.4, 13.6, Z], [28.4, 44.1, Z], [4, 44.1, Z], tex(0, 0.55, 0.05), ATLAS.board);
  b.box(4.2, 27, Z, 7.4, 43.4, -3.6, M.gun, 0.35);                       // back I/O cover
  b.box(8, 40.6, Z, 19.5, 43.2, -5, M.gun, 0.3);                          // top cooling block
  for (let k = 0; k < 9; k++) b.box(8.3 + k * 1.24, 40.4, -5.1, 9.1 + k * 1.24, 43.4, -4.7, M.dark, 0.05);
  b.box(11.6, 29.2, Z, 17.4, 35.4, -6.9, M.grey, 0.1);                    // CPU socket frame
  for (let k = 0; k < 4; k++) b.box(21.05 + k * 1.05, 25.4, Z, 21.55 + k * 1.05, 39.4, -6.6, M.slot, 0.05); // memory slots
  for (const y of [22.6, 16.4]) b.box(8.2, y, Z, 17.6, y + 0.8, -6.3, y > 20 ? M.gun : M.slot, 0.08);       // card slots
  b.box(8.6, 24.1, Z, 18.4, 26, -6.5, M.gun, 0.15).box(8.6, 18.4, Z, 18.4, 20.4, -6.5, M.gun, 0.15);
  b.box(20.2, 14.6, Z, 26.6, 21.4, -6.3, M.gun, 0.25);                    // chipset cooler
  b.box(27.2, 28.5, Z, 28.3, 33.8, -6.1, M.slot, 0.06);
  for (let k = 0; k < 11; k++) b.frame([8.4 + (k % 6) * 1.55, k < 6 ? 39.3 : 27.5, Z], 'z').cyl(0.36, 0, 0.9, M.gun, 12, 0.36, M.chrome);
  b.frame();
  add('board', b, { box: [4, 13.6, -7.6, 28.4, 44.1, -3.6], occ: [[4, 13.6, -8, 28.4, 44.1, -7.2], [4.2, 27, -7.3, 7.4, 43.4, -3.6], [8, 40.6, -7.3, 19.5, 43.2, -5]] });

  // ---------- February: processor (waits for the board, then sits in it)
  const cpu = new Geo(); cpu.box(12.3, 29.9, -6.95, 16.7, 34.7, -6.8, M.pcb, 0.02).box(12.7, 30.4, -6.8, 16.3, 34.2, -6.45, M.chrome, 0.1);
  cpu.quad([12.8, 30.5, -6.44], [16.2, 30.5, -6.44], [16.2, 34.1, -6.44], [12.8, 34.1, -6.44], tex(0, 0.3, 0.9), ATLAS.cpu);
  add('cpu', cpu, { from: [0, 0, 26], box: [12.3, 29.9, -7, 16.7, 34.7, -6.4], occ: [] });

  // ---------- April: storage, on the shroud floor
  const hd = new Geo(); hd.box(27.6, 11.7, -6.5, 35.6, 14.3, 7.6, M.grey, 0.25).box(28.1, 14.3, -6, 35.1, 14.45, 7.1, M.gun, 0.05);
  hd.quad([28.1, 12.1, 7.62], [35.1, 12.1, 7.62], [35.1, 13.85, 7.62], [28.1, 13.85, 7.62], tex(0, 0.6), ATLAS.drive);
  add('storage', hd, { box: [27.6, 11.7, -6.5, 35.6, 14.4, 7.6], occ: [[27.6, 11.7, -6.5, 35.6, 14.4, 7.6]] });

  // ---------- May and July: memory (two kits)
  const stick = (g, x, lit) => {
    g.box(x - 0.34, 25.6, -6.7, x + 0.34, 39.2, lit ? -2.95 : -3.2, lit ? M.black : M.grey, 0.08);
    if (lit) g.box(x - 0.3, 25.8, -2.95, x + 0.3, 39, -2.25, { ...led(3), pat: PAT.glow }, 0.14); else g.box(x - 0.4, 26.2, -4.4, x + 0.4, 38.6, -3.1, M.gun, 0.1);
  };
  const m1 = new Geo(), m2 = new Geo(); stick(m1, 21.3, 0); stick(m1, 23.4, 0); stick(m2, 22.35, 1); stick(m2, 24.45, 1);
  add('memory1', m1, { from: [0, 0, 26], box: [20.9, 25.6, -6.7, 23.8, 39.2, -3.1], occ: [[20.9, 25.6, -6.7, 21.7, 39.2, -3.2], [23, 25.6, -6.7, 23.8, 39.2, -3.2]] });
  add('memory2', m2, { from: [0, 0, 26], box: [22, 25.6, -6.7, 24.8, 39.2, -2.2], occ: [[22, 25.6, -6.7, 22.7, 39.2, -3.1], [24.1, 25.6, -6.7, 24.8, 39.2, -3.1]] });

  // ---------- June: power supply, behind the mesh
  const ps = new Geo(); ps.box(1.4, 3.3, -7.6, 17.4, 10.6, 8.6, M.black, 0.3);
  ps.quad([3, 4.6, 8.63], [15.8, 4.6, 8.63], [15.8, 9.2, 8.63], [3, 9.2, 8.63], tex(6, 0.5), ATLAS.psu);
  add('psu', ps, { box: [1.4, 3.3, -7.6, 17.4, 10.6, 8.6], occ: [[1.4, 3.3, -7.6, 17.4, 10.6, 8.6]] });

  // ---------- August: graphics card 1
  const g1 = new Geo();
  g1.box(1, 19.2, -6.6, 1.4, 24.2, 6, M.alu, 0.05).box(1.4, 23.75, -6.4, 28.2, 24.15, 5.6, M.gun, 0.12);      // bracket, back plate
  g1.quad([2.4, 24.17, 4.8], [21.4, 24.17, 4.8], [21.4, 24.17, -5.6], [2.4, 24.17, -5.6], tex(0, 0.4, 0.5), ATLAS.back);
  g1.box(1.6, 23.4, -6.4, 25, 23.7, 5.3, M.pcb, 0.03);
  g1.box(2, 21.9, -5.8, 27.8, 23.4, 4.7, M.fins, 0.03);                                                       // cooling fins
  g1.box(1.5, 19.3, -6.2, 28.2, 21.9, 5.6, M.black, 0.45);                                                    // shroud
  g1.quad([6.4, 19.65, 5.62], [27.8, 19.65, 5.62], [27.8, 21.65, 5.62], [6.4, 21.65, 5.62], tex(0, 0.45), ATLAS.card1);
  g1.box(1.8, 21.7, 5.2, 27.9, 22, 5.7, M.gun, 0.08);
  for (const x of [8.4, 21]) g1.frame([x, 19.3, -0.4], '-y').cyl(4.6, 0, 0.1, M.dark, 40).ring(4.3, 4.65, 0.14, M.grey).frame();
  add('card1', g1, { box: [1, 19.2, -6.6, 28.2, 24.2, 6], occ: [[1.4, 19.3, -6.6, 28.2, 24.1, 5.6]] });

  // ---------- October: graphics card 2
  const g2 = new Geo();
  g2.box(1, 13, -6.6, 1.4, 17.6, 5, M.alu, 0.05).box(1.5, 17, -6.6, 24, 17.2, 4.6, M.pcb, 0.03);
  g2.quad([1.7, 17.22, 4.5], [23.9, 17.22, 4.5], [23.9, 17.22, -6.5], [1.7, 17.22, -6.5], tex(0, 0.5), ATLAS.gpcb);
  g2.box(1.8, 15.7, -6, 23.6, 17, 3.9, M.fins, 0.03).box(1.6, 12.9, -6.3, 23.9, 15.7, 4.8, M.dark, 0.4);
  g2.quad([9, 13.35, 4.83], [22.4, 13.35, 4.83], [22.4, 15.3, 4.83], [9, 15.3, 4.83], tex(6, 0.4), ATLAS.card2);
  add('card2', g2, { box: [1, 12.9, -6.6, 24, 17.6, 5], occ: [[1.5, 12.9, -6.6, 24, 17.2, 4.8]] });

  // ---------- September: cables
  const cb = new Geo();
  for (let k = 0; k < 8; k++) cb.tube([[27.9, 28.9 + k * 0.6, -5.8], [30.2, 28.8 + k * 0.55, -4.6 + (k % 2) * 0.3], [32, 27.6 + k * 0.4, -6.2], [31, 26.6 + k * 0.35, -9]], 0.24, M.braid, 18, 7);
  for (let k = 0; k < 8; k++) cb.tube([[2 + k * 0.36, 23.1 - k * 0.02, 5.9], [2.1 + k * 0.36, 21, 7.7], [3.2 + k * 0.4, 15.4, 8.3 + k * 0.03], [8 + k * 0.5, 12.5, 7.6 - k * 0.28], [20 + k * 0.5, 12, 6.6 - k * 0.42], [27.6, 12.2, 5.4 - k * 0.3], [27.8, 10, 5 - k * 0.3]], 0.2, M.braid, 34, 7);
  cb.tube([[6, 43.6, -5], [5.4, 45, -4.5], [3.4, 45.2, -7]], 0.4, M.rubber, 12).tube([[29, 20.4, -7.6], [30, 22, -5.4], [33.6, 21.6, -4.6], [35.2, 17.6, -4], [34, 14.6, -4]], 0.22, M.rubber, 24);
  add('cables', cb, { from: [16, 0, 26], box: [5.6, 11.8, -6, 32, 33, 8.4], occ: [] });

  // ---------- November: the cooler. Local origin = middle of the CPU, so it can be turned.
  const cl = new Geo(), PX = [-2.6, 4.2];
  for (const x of PX) {
    cl.box(x - 1.75, -6.2, -3.4, x + 1.75, 6.2, 7.9, M.fins, 0.03).box(x - 1.9, -6.35, 7.9, x + 1.9, 6.35, 8.35, M.black, 0.16);
    for (let k = 0; k < 6; k++) cl.frame([x + (k % 2 ? 0.62 : -0.62), -4.7 + k * 1.88, 8.35], 'z').cyl(0.3, 0, 0.28, M.chrome, 14).frame();
    for (let k = 0; k < 6; k++) cl.tube([[0.6, -2.4 + k * 0.95, -5.6], [x * 0.7 + 0.2, -3.4 + k * 1.3, -5.4], [x, -4.7 + k * 1.88, -4.6], [x, -4.7 + k * 1.88, -3.2]], 0.3, M.copper, 12, 8);
  }
  cl.box(-2, -2.4, -6.4, 3, 2.4, -5.2, M.copper, 0.15);
  const F1 = fan(12, 5.7, 2.1, 1), F2 = fan(12, 5.7, 2.1, 2);
  for (const [f, x] of [[F1, -5.7], [F2, 0.8]]) { const p = place(f.frame, [x, 0, 1.9], 'x'); const o = cl.v.length / 15; cl.v = cl.v.concat(p.v); cl.i = cl.i.concat(p.i.map((k) => k + o)); }
  add('cooler', cl, { pivot: [14.5, 32.3, 0], box: [7.4, 25.9, -6.4, 20.6, 38.7, 8.6], occ: [[10.1, 26, -3.4, 13.7, 38.6, 8.4], [16.9, 26, -3.4, 20.5, 38.6, 8.4]] });
  add('coolfan1', F1.blades, { parent: 'cooler', local: [-5.7, 0, 1.9], axis: 'x', spin: 1 , solid: 1 });
  add('coolfan1_b', F1.blur, { parent: 'cooler', local: [-5.7, 0, 1.9], axis: 'x', spin: 1, blur: 1 });
  add('coolfan2', F2.blades, { parent: 'cooler', local: [0.8, 0, 1.9], axis: 'x', spin: 1 , solid: 1 });
  add('coolfan2_b', F2.blur, { parent: 'cooler', local: [0.8, 0, 1.9], axis: 'x', spin: 1, blur: 1 });

  // ---------- December: case fans
  const FB = fan(12.4, 5.9, 2.2, 0), FT = fan(18.4, 8.8, 2.5, 4, 9, false), FL = fan(18.4, 8.8, 2.5, 5, 9, false);
  const wrap = (g, at, id, from, occ) => add(id, place(g, at, 'x'), { from, occ, box: null });
  wrap(FB.frame, [2.1, 32.6, 0.2], 'backfan', [0, 0, 30], []).box = [0.7, 26.4, -6, 3.4, 38.8, 6.4];
  add('backblades', FB.blades, { parent: 'backfan', local: [2.1, 32.6, 0.2], axis: 'x', spin: 1 , solid: 1 });
  add('backblades_b', FB.blur, { parent: 'backfan', local: [2.1, 32.6, 0.2], axis: 'x', spin: 1, blur: 1 });
  wrap(FT.frame, [37.2, 34.8, 0], 'topfan', [26, 0, 0], []).box = [35.9, 25.6, -9.2, 38.5, 44, 9.2];
  add('topblades', FT.blades, { parent: 'topfan', local: [37.2, 34.8, 0], axis: 'x', spin: 0.62 , solid: 1 });
  add('topblades_b', FT.blur, { parent: 'topfan', local: [37.2, 34.8, 0], axis: 'x', spin: 0.62, blur: 1 });
  wrap(FL.frame, [37.2, 15, 0], 'lowfan', [26, 0, 0], []).box = [35.9, 5.8, -9.2, 38.5, 24.2, 9.2];
  add('lowblades', FL.blades, { parent: 'lowfan', local: [37.2, 15, 0], axis: 'x', spin: 0.62 , solid: 1 });
  add('lowblades_b', FL.blur, { parent: 'lowfan', local: [37.2, 15, 0], axis: 'x', spin: 0.62, blur: 1 });

  // ---------- 2027: the empty slot
  add('next', new Geo(), { box: [29, 16.6, -5.5, 34.4, 24.6, 6], never: true });

  const room = new Geo();
  room.quad([-150, 0, 120], [190, 0, 120], [190, 0, -46], [-150, 0, -46], hex(0x4a4038, 0.42, 0, PAT.desk), [0, 0, 1, 1]);
  room.quad([-190, -40, -46], [230, -40, -46], [230, 170, -46], [-190, 170, -46], hex(0x8f8a80, 0.9, 0, PAT.wall));
  add('room', room, { always: true, room: true });
  return parts;
}

return { ATLAS, fan, buildModel };
})();
const _atlas = (() => {
// One canvas holds every printed surface: board traces, card labels, stickers. Alpha below 1 means bare metal.
const { ATLAS } = _model;
function drawAtlas(size = 2048) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const area = (r, fn, asp) => { // asp = real width / height of the surface, so letters keep their shape
    const [u0, v0, u1, v1] = r, W = (u1 - u0) * size, H = (v1 - v0) * size; x.save(); x.translate(u0 * size, (1 - v1) * size); x.beginPath(); x.rect(0, 0, W, H); x.clip(); if (asp) { const k = W / H / asp; x.scale(k, 1); fn(W / k, H); } else fn(W, H); x.restore(); };
  const font = (px, w = 700) => `${w} ${px}px "Segoe UI","Helvetica Neue",Arial,sans-serif`;
  const pads = (n, W, H, col) => { for (let k = 0; k < n; k++) { const s = 2 + rnd() * 5, a = rnd() * W, b = rnd() * H; x.fillStyle = col[(rnd() * col.length) | 0]; x.fillRect(a, b, s * (1 + rnd() * 2), s); } };
  const traces = (n, W, H, col) => { x.strokeStyle = col; x.lineWidth = Math.max(1, size / 1500); for (let k = 0; k < n; k++) { let a = rnd() * W, b = rnd() * H, d = (rnd() * 8) | 0; x.beginPath(); x.moveTo(a, b); for (let q = 0; q < 4; q++) { const l = 14 + rnd() * 90; a += Math.cos(d * 0.7854) * l; b += Math.sin(d * 0.7854) * l; x.lineTo(a, b); d += rnd() > 0.5 ? 1 : -1; } x.stroke(); } };
  const chips = (n, W, H) => { for (let k = 0; k < n; k++) { const w = 14 + rnd() * 44, h = 12 + rnd() * 30, a = rnd() * W, b = rnd() * H; x.fillStyle = '#8b929c'; for (let q = 0; q < w; q += 6) { x.fillRect(a + q, b - 3, 3, h + 6); } x.fillStyle = '#0c0d0f'; x.fillRect(a, b, w, h); } };
  area(ATLAS.board, (W, H) => { x.fillStyle = '#14181d'; x.fillRect(0, 0, W, H); traces(620, W, H, '#1f262e'); traces(160, W, H, '#28313b'); pads(1500, W, H, ['#6a7079', '#a89058', '#2b2f36', '#8d949e']); chips(34, W, H);
    x.fillStyle = '#c9d0da'; x.font = font(H * 0.017, 600); x.fillText('BOARD · MARCH 2026', W * 0.42, H * 0.975); x.strokeStyle = '#4b535e'; x.lineWidth = 2; x.strokeRect(6, 6, W - 12, H - 12); });
  area(ATLAS.gpcb, (W, H) => { x.fillStyle = '#10151a'; x.fillRect(0, 0, W, H); traces(300, W, H, '#1c242c'); pads(700, W, H, ['#6a7079', '#a89058', '#8d949e']); chips(20, W, H); });
  area(ATLAS.card1, (W, H) => { x.fillStyle = '#0b0c0e'; x.fillRect(0, 0, W, H); x.fillStyle = '#aeb4be'; x.textBaseline = 'middle'; x.font = font(H * 0.66, 600); x.fillText('RTX 5060 Ti', W * 0.04, H * 0.54); x.font = font(H * 0.4, 400); x.fillText('16 GB · makes the pictures', W * 0.44, H * 0.56); }, 10.7);
  area(ATLAS.card2, (W, H) => { x.clearRect(0, 0, W, H); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = font(H * 0.7, 800); x.fillText('RTX 3060', W * 0.04, H * 0.52); }, 6.9);
  area(ATLAS.psu, (W, H) => { x.clearRect(0, 0, W, H); x.fillStyle = '#7dffb0'; x.textBaseline = 'middle'; x.font = font(H * 0.34, 800); x.fillText('1200 W', W * 0.06, H * 0.5); }, 2.78);
  area(ATLAS.drive, (W, H) => { x.fillStyle = '#d6dae0'; x.fillRect(0, 0, W, H); x.fillStyle = '#16181c'; x.textBaseline = 'middle'; x.font = font(H * 0.34, 800); x.fillText('STORAGE', W * 0.06, H * 0.36); x.font = font(H * 0.18, 500); x.fillText('April 2026', W * 0.06, H * 0.72); for (let k = 0; k < 22; k++) x.fillRect(W * 0.66 + k * W * 0.013, H * 0.2, 1 + ((k * 7) % 4), H * 0.6); }, 4);
  area(ATLAS.cpu, (W, H) => { x.fillStyle = 'rgba(200,205,214,.004)'; x.fillRect(0, 0, W, H); x.fillStyle = '#23272e'; x.textAlign = 'center'; x.font = font(H * 0.17, 700); x.fillText('CORE', W / 2, H * 0.36); x.fillText('ULTRA 7', W / 2, H * 0.56); x.font = font(H * 0.1, 500); x.fillText('270K PLUS', W / 2, H * 0.74); });
  area(ATLAS.back, (W, H) => { x.fillStyle = '#14161a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#2b3038'; x.lineWidth = H * 0.012; for (let k = -4; k < 14; k++) { x.beginPath(); x.moveTo(k * W * 0.1, H); x.lineTo(k * W * 0.1 + H * 0.9, 0); x.stroke(); } x.fillStyle = '#7d8490'; x.font = font(H * 0.13, 700); x.fillText('16 GB', W * 0.06, H * 0.86); });
  return c;
}

return { drawAtlas };
})();
const _lights = (() => {
// Light patterns, the way the real PC shows them: 12 lights on the case fans, 8 on the cooler, 10 on each memory stick.
const TAU = 6.28319, hsv = (h, s, v) => [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))); });
const noise = (x) => { const i = Math.floor(x), f = x - i, h = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
const WHERE = [0.5, 0.62, 0.72, 0.86, 1.02, 1.12, 0, 0]; // where each light group sits on the colour wheel
// at(t seconds, p position 0..1 around the ring or up the stick, g light group) -> linear rgb
const PATTERNS = {
  // colour travels through the case from back to front, as in the slow-motion clip; one part only holds a slice of it
  Rainbow: (t, p, g) => hsv((((0.16 * Math.sin(TAU * p) + WHERE[g] - t * 0.12) % 1) + 1) % 1, 1, 1),
  Aurora: (t, p, g) => mix([0.02, 0.9, 0.45], [0.35, 0.05, 1], 0.5 + 0.5 * Math.sin(TAU * p + t * 0.6 + g * 1.3)).map((v) => v * (0.45 + 0.75 * noise(p * 3 + t * 0.7 + g * 9))),
  Fire: (t, p, g) => { const n = noise(p * 5 + g * 17 + t * 3.2) * 0.6 + noise(p * 11 - t * 5) * 0.4; return [1.1 * (0.35 + n), 0.32 * n * n * 1.8, 0.02 * n]; },
  Ocean: (t, p, g) => mix([0, 0.1, 0.9], [0, 0.9, 0.85], 0.5 + 0.5 * Math.sin(TAU * p * 2 - t * 1.1 + g)),
  Comet: (t, p, g) => { const d = (((t * 0.55 + g * 0.11 - p) % 1) + 1) % 1, k = Math.exp(-d * 7); return mix([0, 0.01, 0.05], [0.25, 0.55, 1.2], k); },
  Breathing: (t) => [0.9, 0.12, 1].map((v) => v * (0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.3), 1.6))),
  Holidays: (t, p, g) => { const k = Math.floor(p * 8 + g + t * 0.9) % 2; return k ? [1, 0.02, 0.02] : [0.02, 0.8, 0.08]; },
};
const N_LED = 24;
const GROUPS = 8;
class Lights {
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

return { PATTERNS, N_LED, GROUPS, Lights };
})();
const _shaders = (() => {
// All GLSL. The idea that carries the look: every light's soft shadow is stored in a small 3D volume of the case's inside,
// recomputed on the graphics chip when a part goes in. A pixel then looks up eight shadows with two texture reads.
const VOL = { min: [-1, 1, -11], size: [42, 47, 23], dim: [60, 68, 34] };
const f3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
const vec3 VMIN=${f3(VOL.min)},VSIZE=${f3(VOL.size)};
#define N_L 8
`;
const QUAD = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

const VOLUME = `${HEAD}
in vec2 uv;layout(location=0)out vec4 A;layout(location=1)out vec4 B;layout(location=2)out vec4 C;
uniform sampler3D uOcc;uniform float uLayer;uniform vec4 uL[N_L];uniform vec3 uAx[N_L];uniform vec3 uKey;
float occ(vec3 p){vec3 q=(p-VMIN)/VSIZE;if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 0.;return textureLod(uOcc,q,0.).r;}
float march(vec3 a,vec3 b,float lead,float tail){vec3 d=b-a;float len=length(d);d/=max(len,1e-3);float T=1.;bool inside=true;
 for(float t=lead;t<len-tail;t+=.72){float o=occ(a+d*t);if(inside){if(o<.3)inside=false;else if(t>1.9)inside=false;}if(!inside)T*=1.-smoothstep(.22,.75,o);if(T<.02)return 0.;}return T;}
float light(int i,vec3 p){vec4 L=uL[i];vec3 ax=uAx[i];float s=0.;
 if(i==3){for(int k=0;k<6;k++)s+=march(p,L.xyz+ax*(float(k)/5.*2.-1.)*L.w,.7,1.3);return s/6.;}
 vec3 u=abs(ax.y)>.5?vec3(1,0,0):vec3(0,1,0),v=cross(ax,u);
 for(int k=0;k<7;k++){float a=float(k)*.8976;s+=march(p,L.xyz+(u*cos(a)+v*sin(a))*L.w,.7,1.);}return s/7.;}
void main(){vec3 p=VMIN+vec3(uv,(uLayer+.5)/${VOL.dim[2]}.)*VSIZE;
 A=vec4(light(0,p),light(1,p),light(2,p),light(3,p));
 float key=0.;for(int k=0;k<5;k++){vec3 j=vec3(sin(float(k)*2.4),cos(float(k)*2.4),0.)*.09*sqrt(float(k));key+=march(p,p+normalize(uKey+j)*46.,.7,0.);}
 B=vec4(light(4,p),light(5,p),light(6,p),key/5.);
 float ao=0.,sky=0.;for(int k=0;k<16;k++){float z=1.-(float(k)+.5)/8.,r=sqrt(1.-z*z),a=float(k)*2.39996;vec3 d=vec3(cos(a)*r,sin(a)*r,z);ao+=march(p,p+d*6.,.8,0.);if(z>0.)sky+=march(p,p+d*30.,.8,0.);}
 C=vec4(ao/16.,sky/8.,0,1);}`;

const VERT = `#version 300 es
precision highp float;
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aUv;layout(location=3)in vec3 aC;layout(location=4)in vec4 aM;
uniform mat4 uVP,uM;out vec3 P,N;out vec2 T;out vec3 Col;flat out vec4 Mat;
void main(){vec4 w=uM*vec4(aP,1.);P=w.xyz;N=mat3(uM)*aN;T=aUv;Col=aC;Mat=aM;gl_Position=uVP*w;}`;

const LIGHT = `
uniform sampler3D uVA,uVB,uVC;uniform sampler2D uLed;uniform vec4 uL[N_L];uniform vec3 uAx[N_L];uniform vec3 uLC[N_L];uniform vec3 uKey,uKeyC,uAmb;
float box1(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x);}
// Light that leaves the case: through the open side, or through the two round openings of the front.
float spill(vec3 p,vec3 l){vec3 d=l-p;if(p.z>10.75){float t=(10.6-p.z)/d.z;vec3 q=p+d*t;return box1(q.x,1.4,38.4,1.6)*box1(q.y,12.2,45.,1.8);}
 if(p.x>40.2){float t=(40.-p.x)/d.x;vec3 q=p+d*t;return .55*max(smoothstep(9.6,8.2,length(q.yz-vec2(34.8,0))),smoothstep(9.6,8.2,length(q.yz-vec2(15.,0))));}
 if(p.x<-.1){float t=(-p.x)/d.x;vec3 q=p+d*t;return smoothstep(6.6,5.,length(q.yz-vec2(32.6,.2)));}return 0.;}
bool inBox(vec3 p){vec3 q=(p-VMIN)/VSIZE;return p.x>-.1&&p.x<40.15&&p.y>2.3&&p.y<46.4&&p.z<10.7&&p.z>-10.;}
`;
const FRAG = `${HEAD}${LIGHT}
in vec3 P,N;in vec2 T;in vec3 Col;flat in vec4 Mat;layout(location=0)out vec4 O;
uniform vec3 uEye;uniform sampler2D uAtlas,uRefl;uniform float uTime,uSpin,uFlash,uRm,uMirror,uGlassOff,uLogo,uPhone;uniform vec2 uRes;uniform vec3 uFlashC;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 led(float g,float x){return textureLod(uLed,vec2(x,(g+.5)/8.),0.).rgb;}
float D(float a,float nh){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
float G(float a,float nv,float nl){float k=a*.5+.0001;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
vec3 brdf(vec3 n,vec3 v,vec3 l,vec3 alb,vec3 f0,float a,float aw,float metal){float nl=max(dot(n,l),0.);if(nl<=0.)return vec3(0);vec3 h=normalize(v+l);float nh=max(dot(n,h),0.),nv=max(dot(n,v),.05),vh=max(dot(v,h),0.);
 vec3 F=f0+(1.-f0)*pow(1.-vh,5.);float sc=a/aw;return (alb*(1.-metal)*.3183*(1.-F)+F*min(D(aw,nh)*sc*sc*G(a,nv,nl),30.))*nl;}
vec3 env(vec3 r){vec3 c=mix(vec3(.004,.005,.008),vec3(.012,.015,.024),smoothstep(-.2,.9,r.y));vec2 q=vec2(r.x/max(r.z,.05),r.y/max(r.z,.05));float w=r.z>0.?box1(q.x,-1.5,-.35,.12)*box1(q.y,.05,1.15,.12):0.;return c+uKeyC*w*.55;}
void main(){
 if(uMirror>.5&&P.y<0.)discard;
 vec3 V=normalize(uEye-P),n=normalize(N);if(dot(n,V)<0.)n=-n;
 vec3 alb=Col,em=vec3(0);float rough=Mat.x,metal=Mat.y,g=Mat.w;int pat=int(Mat.z+.5);float alpha=1.;
 vec2 fw=max(fwidth(T),vec2(1e-5));
 if(pat==1){float w=fw.x+fw.y;float s=abs(fract(T.x*2.6)-.5)*2.;float q=T.y;float line=abs(fract(P.z*2.4)-.5)*2.;float fz=fwidth(P.z)*2.4;float k=mix(smoothstep(.25,.6,line),.55,clamp(fz*1.6,0.,1.));alb*=mix(.12,1.,k);metal*=.6+.4*k;}
 else if(pat==2){vec2 q=T*3.1;q.x+=step(1.,mod(q.y,2.))*.5;vec2 c=fract(q)-.5;float aa=max(fw.x,fw.y)*3.1;float hole=smoothstep(.36+aa,.36-aa,length(c));alpha=1.-mix(hole,.5,clamp(aa*1.7-.35,0.,1.));
  if(P.x>39.5){float f=max(smoothstep(9.2,9.,length(P.yz-vec2(34.8,0))),smoothstep(9.2,9.,length(P.yz-vec2(15.,0))));alpha=max(alpha,1.-f);alb*=.7;}}
 else if(pat==3){vec4 t=texture(uAtlas,T);alb=pow(t.rgb,vec3(2.2));if(g>5.5){em=led(6.,.5)*t.rgb*uLogo;if(t.a<.02)discard;}else{metal=max(metal,1.-t.a);if(metal>.9)alb=vec3(.72,.74,.78);rough=mix(rough,.28,1.-t.a);}}
 else if(pat==5){em=led(g,T.x)*(g>6.5?5.:7.5);alb=vec3(.7);}
 else if(pat==11){float t=clamp((P.y-25.8)/13.2,0.,1.);em=led(3.,.03+t*.55)*3.1;alb=vec3(.8);}
 else if(pat==6){float r=T.y;vec3 L=led(g,T.x+uSpin/6.28319);em=L*(3.6*exp(-r*2.7)+.2)*(.72+.28*abs(dot(n,V)));alb*=.5;}
 else if(pat==12){g=floor(Mat.w);float nb=floor((Mat.w-g)*100.+.5);float r=T.y,an=atan(P.y,P.z);float a0=T.x*6.28319;float st=.5+.5*sin(a0*nb-r*5.5-uSpin*nb);vec3 L=led(g,T.x);em=L*(5.2*exp(-r*2.6)+.42*(1.-r))*(.55+.75*st*st)*(.55+.45*abs(dot(n,V)));alb*=.2;alpha=mix(.99,.82,r)*mix(.75,1.,st);}
 else if(pat==7){vec2 w=P.xz*vec2(.045,.42);float gr=vn(w*vec2(1.,3.)+vn(P.xz*vec2(.03,.12))*5.);float fine=vn(P.xz*vec2(.25,5.));float pl=floor((P.z+200.)/17.);float seam=smoothstep(.0,.12,abs(fract((P.z+200.)/17.)-.5)*-2.+1.);alb*=(.55+.5*gr+.16*fine)*(.85+.3*h21(vec2(pl,3.)))*mix(.35,1.,seam);n=normalize(n+vec3(0,0,(fine-.5)*.05));rough=.34+.2*gr;}
 else if(pat==9){float b=vn(P.xz*vec2(9.,1.)+P.yy*7.);rough*=.85+.3*b;}
 else if(pat==10){float b=abs(fract(T.y*3.+T.x)-.5)*2.;alb*=.5+.9*b;}
 float a=max(rough*rough,.02);vec3 f0=mix(vec3(.04),alb,metal);vec3 col=vec3(0);
 bool in0=inBox(P)&&pat!=7&&pat!=8;vec4 va=vec4(0),vb=vec4(0),vc=vec4(1);
 if(in0){vec3 q=(P+n*.85+V*.25-VMIN)/VSIZE;va=texture(uVA,q);vb=texture(uVB,q);vc=texture(uVC,q);}
 vec3 R=reflect(-V,n);vec3 bounce=vec3(0);
 for(int i=0;i<7;i++){vec3 LC=uLC[i];if(LC.r+LC.g+LC.b<.0005)continue;vec4 L=uL[i];vec3 c=L.xyz;float rad=L.w*.55;
  if(i==3){float t=clamp(dot(P-c,uAx[3]),-L.w,L.w);c+=uAx[3]*t;rad=.8;}
  float vis=in0?(i<4?va[i]:vb[i-4]):2.6*spill(P,c);if(vis<.003)continue;
  vec3 d=c-P;float d2=dot(d,d);vec3 cr=dot(d,R)*R-d;vec3 rp=d+cr*clamp(rad/max(length(cr),1e-3),0.,1.);float ds=sqrt(d2);
  float aw=clamp(a+rad/(3.*ds),0.,1.);float at=1./(d2+rad*rad+3.);
  float nl=dot(n,d/ds);vec3 diff=alb*(1.-metal)*.3183*max((nl+.25)/1.25,0.);
  col+=LC*vis*at*(diff+brdf(n,V,normalize(rp),vec3(0),f0,a,aw,metal));bounce+=LC*vis/(d2+90.);}
 float kv=in0?vb.w:1.;
 if(pat==7){vec2 o=max(abs(P.xz-vec2(20,0))-vec2(20,10.4),0.);float ds=length(o);kv=mix(.25,1.,smoothstep(0.,26.,ds+max(0.,P.z-4.)*.4));vc.x=mix(.12,1.,smoothstep(-1.,9.,ds));vc.y=vc.x;}
 if(pat==8)kv=.35;
 col+=uKeyC*kv*brdf(n,V,uKey,alb,f0,a,a,metal)*3.1416;
 col+=alb*(uAmb*vc.x*(.35+.65*vc.y)+bounce*.5*vc.x)*(1.-metal*.6);
 vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-max(dot(n,V),0.),5.);
 if(pat!=7&&pat!=8)col+=env(R)*F*(in0?vc.y*vc.x:1.)*(1.-rough*.6);
 if(!in0&&pat!=7&&pat!=8){float rim=pow(1.-max(dot(n,V),0.),4.);col+=uKeyC*rim*.10*max(0.,.4+n.y*.3+n.x*.4);}
 if(pat==7&&uMirror<.5){vec2 uv=gl_FragCoord.xy/uRes;float dist=length(P-uEye);uv+=vec2((vn(P.xz*vec2(.3,2.4))-.5)*.010,(vn(P.xz*vec2(.3,1.2)+7.)-.5)*.02);float lod=1.2+rough*3.;vec3 rf=textureLod(uRefl,uv,lod).rgb*.6+textureLod(uRefl,uv,lod+1.6).rgb*.4;float fr=.05+.6*pow(1.-max(V.y,0.),4.);col+=rf*fr;
  col*=smoothstep(150.,40.,length(P.xz-vec2(20,8)));}
 if(pat==8){float r=length((P.xy-vec2(20,34))*vec2(.8,1.));col*=.6*smoothstep(120.,10.,r);}
 col+=em;col+=uFlashC*uFlash*(.03+.5*pow(1.-abs(dot(n,V)),2.));
 O=vec4(col,alpha);}`;

const LINEV = `#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in float aT;uniform mat4 uVP;out float t;out vec3 P;void main(){t=aT;P=aP;gl_Position=uVP*vec4(aP,1.);}`;
const LINEF = `#version 300 es
precision highp float;in float t;in vec3 P;out vec4 O;uniform vec3 uC;uniform float uA,uTime;void main(){float d=smoothstep(.45,.55,abs(fract(t*.8-uTime*.12)-.5)*2.);O=vec4(uC*(.35+.65*d)*uA,1.);}`;

const GLASS = `${HEAD}
in vec3 P,N;in vec2 T;in vec3 Col;flat in vec4 Mat;out vec4 O;uniform vec3 uEye,uKeyC;uniform float uGA;
float box1(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x);}
void main(){vec3 V=normalize(uEye-P),n=vec3(0,0,1),r=reflect(-V,n);float F=.045+.95*pow(1.-max(dot(n,V),0.),5.);
 vec2 q=r.xy/max(r.z,.05);float dg=q.x+q.y*.42;float w=box1(dg,-.60,-.47,.018)+.55*box1(dg,-.43,-.40,.012);
 vec2 e=min(P.xy-vec2(.9,11.9),vec2(39.1,45.6)-P.xy);float edge=smoothstep(.35,0.,min(e.x,e.y));
 vec3 c=uKeyC*(w*F*2.6+edge*.10)+vec3(.0012,.0015,.0022);O=vec4(c*uGA,mix(0.,.22+F*.5,uGA));}`;

// Dust in the air: walks from the eye through the light volume and adds what each lamp lights up on the way.
const HAZE = `${HEAD}
in vec2 uv;out vec4 O;uniform sampler2D uDepth;uniform sampler3D uVA,uVB;uniform vec4 uL[N_L];uniform vec3 uLC[N_L];uniform mat4 uIVP;uniform vec3 uEye;uniform float uTime;uniform float uSteps;
void main(){float z=texture(uDepth,uv).r;vec4 h=uIVP*vec4(uv*2.-1.,z*2.-1.,1.);vec3 e=h.xyz/h.w,d=e-uEye;float far=length(d);d/=far;
 vec3 lo=vec3(.7,11.8,-8.),hi=vec3(39.9,45.4,10.6);vec3 t0=(lo-uEye)/d,t1=(hi-uEye)/d,a=min(t0,t1),b=max(t0,t1);float n=max(max(a.x,a.y),max(a.z,0.)),f=min(min(b.x,b.y),min(b.z,far));vec3 s=vec3(0);
 if(f>n){float st=(f-n)/uSteps,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(float k=0.;k<uSteps;k++){vec3 p=uEye+d*(n+st*(k+j));vec3 q=(p-VMIN)/VSIZE;vec4 A=textureLod(uVA,q,0.),B=textureLod(uVB,q,0.);
   for(int i=0;i<7;i++){vec3 v=uL[i].xyz-p;float vis=i<4?A[i]:B[i-4];s+=uLC[i]*vis/(dot(v,v)+14.)*st;}}}
 O=vec4(s*.00125,1.);}`;

const DOWN = `#version 300 es
precision highp float;in vec2 uv;out vec4 O;uniform sampler2D uS;uniform vec2 uPx;uniform float uFirst;
vec3 s(float x,float y){vec3 c=texture(uS,uv+vec2(x,y)*uPx).rgb;if(uFirst>.5){c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.35,1.6,l);c/=1.+l*.05;}return c;}
void main(){vec3 c=s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625;O=vec4(c,1.);}`;
const UP = `#version 300 es
precision highp float;in vec2 uv;out vec4 O;uniform sampler2D uS;uniform vec2 uPx;uniform float uK;
void main(){vec3 c=texture(uS,uv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1:1,(i&1)==0?-1:1);c+=texture(uS,uv+o*uPx).rgb*2.;vec2 q=i<2?vec2(o.y,0):vec2(0,o.y);c+=texture(uS,uv+q*uPx*1.4).rgb;}O=vec4(c/16.*uK,1.);}`;
const FINAL = `#version 300 es
precision highp float;in vec2 uv;out vec4 O;uniform sampler2D uS,uB,uH;uniform float uExp,uTime,uFade;uniform vec2 uRes;
vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
void main(){vec2 hp=1./vec2(textureSize(uH,0));vec3 hz=vec3(0);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)hz+=texture(uH,uv+vec2(i,j)*hp*1.1).rgb;vec3 c=texture(uS,uv).rgb+hz/9.+texture(uB,uv).rgb*.11;vec2 q=uv-.5;c*=1.-dot(q,q)*.7;c=aces(c*uExp);c=pow(c,vec3(1./2.2));
 float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(.06711056,.00583715))));c+=(g-.5)/170.;O=vec4(c*uFade,1.);}`;

return { VOL, QUAD, VOLUME, VERT, FRAG, LINEV, LINEF, GLASS, HAZE, DOWN, UP, FINAL };
})();
const _engine = (() => {
// The renderer: plain WebGL2, no library.
const { Geo, STRIDE } = _geo;
const { buildModel } = _model;
const { drawAtlas } = _atlas;
const { Lights, N_LED, GROUPS } = _lights;
const S = _shaders;

const TAU = Math.PI * 2, V = S.VOL;
const mul = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) r[c * 4 + k] = a[k] * b[c * 4] + a[4 + k] * b[c * 4 + 1] + a[8 + k] * b[c * 4 + 2] + a[12 + k] * b[c * 4 + 3]; return r; };
const id = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const move = (x, y, z) => { const m = id(); m[12] = x; m[13] = y; m[14] = z; return m; };
const rot = (ax, a) => { const c = Math.cos(a), s = Math.sin(a), m = id(); if (ax === 'z') { m[0] = c; m[1] = s; m[4] = -s; m[5] = c; } if (ax === 'x') { m[5] = c; m[6] = s; m[9] = -s; m[10] = c; } if (ax === 'y') { m[0] = c; m[2] = -s; m[8] = s; m[10] = c; } return m; };
const AX_X = new Float32Array([0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1]); // local z -> world x (same as Geo.frame 'x')
const invert = (m) => { const a = Array.from(m), n = 4, I = Array.from(id()); const M = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => a[c * 4 + r]).concat([0, 1, 2, 3].map((c) => I[c * 4 + r])));
  for (let i = 0; i < n; i++) { let p = i; for (let r = i; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; M[i] = M[i].map((v) => v / d); for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i]; M[r] = M[r].map((v, k) => v - f * M[i][k]); } }
  const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = M[r][c + 4]; return o; };
// Air in November: [crooked cooler, straight cooler]. A drawing of the direction, not a measurement.
function air() {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), sets = [[], []];
  const line = (set, pts) => { let d = rnd() * 3, prev = null; for (const p of pts) { if (prev) { const n = d + Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]) * 0.16; sets[set].push(...prev, d, ...p, n); d = n; } prev = p; } };
  const curve = (f, n = 26) => Array.from({ length: n + 1 }, (_, k) => f(k / n));
  for (let k = 0; k < 44; k++) { const y = 26.4 + rnd() * 11.6, z = -3 + rnd() * 11, w = rnd() * 6, s = 1.2 + rnd() * 2.4; line(1, curve((u) => { const x = 39 - u * 47, far = Math.max(0, (x - 21) / 18); return [x, y + Math.sin(w + u * 7) * 0.5 * far * s + (y - 32) * far * 0.35, z + Math.cos(w + u * 6) * 0.35 * far * s]; })); }
  for (let k = 0; k < 44; k++) { const x = 8.8 + rnd() * 11.4, z = -2.6 + rnd() * 10.4, up = k % 2, w = rnd() * 6, side = x > 14.5 ? 1 : -1; line(0, curve((u) => { const e = Math.max(0, u - 0.55) / 0.45; return [x + Math.sin(w + u * 5) * 0.5 + side * e * e * 7, up ? 33 + 12.6 * Math.sin(Math.min(1, u * 1.45) * 1.57) - e * e * 2 : 31.5 - 8.2 * Math.sin(Math.min(1, u * 1.45) * 1.57) + e * e * 1.4, z + e * 1.5]; })); }
  return sets;
}
const ease = (t) => 1 - Math.pow(1 - t, 3);
const nrm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };

class Machine {
  constructor(canvas, o = {}) {
    this.cv = canvas; this.o = o;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep });
    if (!gl) throw new Error('no webgl2');
    this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    this.lights = new Lights(); this.yaw = 0.5; this.pitch = 0.13; this.zoom = 1; this.ty = this.yaw; this.tp = this.pitch; this.shift = [0, 0]; this.tshift = [0, 0]; this.spin = 0; this.time = 0; this.fanSpeed = 0; this.tilt = 0; this.tiltT = 0; this.glass = 1; this.glassT = 1; this.air = 0; this.airT = 0; this.exp = 1; this.expT = 1; this.scale = 1; this.slow = 0;
    this.level = new Array(GROUPS).fill(0); this.levelT = new Array(GROUPS).fill(0); this.tint = new Array(GROUPS).fill(null); this.keyT = this.key = 0.5;
    this.build(); this.resize();
  }
  prog(v, f) {
    const gl = this.gl, p = gl.createProgram(); const sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(sh.map((h) => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(p));
    const u = {}; for (let k = 0; k < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); k++) { const n = gl.getActiveUniform(p, k).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  build() {
    const gl = this.gl;
    this.P = { main: this.prog(S.VERT, S.FRAG), glass: this.prog(S.VERT, S.GLASS), line: this.prog(S.LINEV, S.LINEF), vol: this.prog(S.QUAD, S.VOLUME), haze: this.prog(S.QUAD, S.HAZE), down: this.prog(S.QUAD, S.DOWN), up: this.prog(S.QUAD, S.UP), fin: this.prog(S.QUAD, S.FINAL) };
    this.parts = buildModel(); this.by = {};
    const gp = new Geo(); gp.quad([0.4, 11.4, 10.68], [39.6, 11.4, 10.68], [39.6, 46.1, 10.68], [0.4, 46.1, 10.68], { c: [0, 0, 0], rough: 0, metal: 0, pat: 0, group: 0 }); this.pane = { geo: gp };
    let nv = 0, ni = 0; for (const p of [...this.parts, this.pane]) { nv += p.geo.v.length; ni += p.geo.i.length; }
    const v = new Float32Array(nv), ix = new Uint32Array(ni); let a = 0, b = 0;
    for (const p of [...this.parts, this.pane]) { v.set(p.geo.v, a); const base = a / STRIDE; for (let k = 0; k < p.geo.i.length; k++) ix[b + k] = p.geo.i[k] + base; p.first = b; p.count = p.geo.i.length; a += p.geo.v.length; b += p.geo.i.length; delete p.geo; p.t = p.always ? 1 : 0; p.on = !!p.always; p.flash = 0; if (p.id) this.by[p.id] = p; }
    this.tris = ni / 3;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    [[3, 0], [3, 3], [2, 6], [3, 8], [4, 11]].forEach(([n, o], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, STRIDE * 4, o * 4); });
    // outlines of parts that are still to come
    const ln = []; for (const p of this.parts) if (p.box) { const [x0, y0, z0, x1, y1, z1] = p.box; p.lf = ln.length / 4; const c = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]; for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) ln.push(...c[i], 0, ...c[j], Math.hypot(...c[i].map((q, k) => q - c[j][k]))); p.lc = ln.length / 4 - p.lf; }
    this.airRange = air().map((v) => { const first = ln.length / 4; for (const x of v) ln.push(x); return [first, v.length / 4]; });
    this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ln), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
    this.evao = gl.createVertexArray();
    // textures
    const at = this.tAtlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, at); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas(this.o.small ? 1024 : 2048)); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.tLed = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tLed); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N_LED, GROUPS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.par(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    const t3 = (f, k) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, f, ...V.dim); this.par(gl.TEXTURE_3D, gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE); return t; };
    this.tOcc = t3(gl.R8); this.vol = [t3(gl.RGBA8), t3(gl.RGBA8), t3(gl.RGBA8)];
    this.vfb = gl.createFramebuffer(); this.volLayer = V.dim[2]; this.occ();
  }
  par(t, f, w) { const gl = this.gl; gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(t, gl.TEXTURE_WRAP_S, w); gl.texParameteri(t, gl.TEXTURE_WRAP_T, w); }
  // Fill the block map with everything that is in the case now, then ask for new shadows.
  occ() {
    const gl = this.gl, [w, h, d] = V.dim, o = new Uint8Array(w * h * d), cs = V.size.map((s, k) => s / V.dim[k]);
    for (const p of this.parts) if (p.on && p.occ) for (let bx of p.occ) {
      if (p.id === 'cooler' && this.tiltT) { const [px, py] = p.pivot, r = [[bx[0], bx[1]], [bx[3], bx[4]]].map(([x, y]) => [px - (y - py), py + (x - px)]); bx = [Math.min(r[0][0], r[1][0]), Math.min(r[0][1], r[1][1]), bx[2], Math.max(r[0][0], r[1][0]), Math.max(r[0][1], r[1][1]), bx[5]]; }
      const lo = [0, 1, 2].map((k) => Math.max(0, Math.floor((bx[k] - V.min[k]) / cs[k]))), hi = [0, 1, 2].map((k) => Math.min(V.dim[k] - 1, Math.floor((bx[k + 3] - V.min[k]) / cs[k])));
      for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) {
        let c = 255; [x, y, z].forEach((q, k) => { const a = V.min[k] + q * cs[k]; c *= Math.max(0, Math.min(a + cs[k], bx[k + 3]) - Math.max(a, bx[k])) / cs[k]; }); const i = x + w * (y + h * z);
        const thin = Math.min(bx[3] - bx[0], bx[4] - bx[1], bx[5] - bx[2]) < 1 ? 1.6 : 1; o[i] = Math.min(255, o[i] + c * thin); }
    }
    gl.bindTexture(gl.TEXTURE_3D, this.tOcc); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, w, h, d, gl.RED, gl.UNSIGNED_BYTE, o); this.volLayer = 0;
  }
  lightPos() {
    const q = this.tiltT, c = (dx) => (q ? [14.5, 32.3 + dx, 1.9] : [14.5 + dx, 32.3, 1.9]), a = q ? [0, 1, 0] : [1, 0, 0];
    return { p: [[2.6, 32.6, 0.2, 3], [...c(-5.2), 3.2], [...c(1.3), 3.2], [23.4, 32.4, -1.7, 6.4], [36.6, 34.8, 0, 4.2], [36.6, 15, 0, 4.2], [9.5, 14.4, 5.6, 2], [37.5, 46.9, 6.6, 0.5]].flat(), a: [[1, 0, 0], a, a, [0, 1, 0], [1, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]].flat() };
  }
  runVol(n) {
    const gl = this.gl; if (this.volLayer >= V.dim[2]) return; const { p, u } = this.P.vol, L = this.lightPos(); gl.useProgram(p); gl.bindVertexArray(this.evao); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.vfb); gl.viewport(0, 0, V.dim[0], V.dim[1]);
    this.tx(0, gl.TEXTURE_3D, this.tOcc, u.uOcc); gl.uniform4fv(u.uL, L.p); gl.uniform3fv(u.uAx, L.a); gl.uniform3fv(u.uKey, this.keyDir());
    for (; n > 0 && this.volLayer < V.dim[2]; n--, this.volLayer++) { this.vol.forEach((t, k) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, t, 0, this.volLayer)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]); gl.uniform1f(u.uLayer, this.volLayer); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  keyDir() { return nrm([-0.42, 0.5, 0.78]); }
  tx(unit, type, t, loc) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(type, t); if (loc) gl.uniform1i(loc, unit); }
  target(w, h, o = {}) {
    const gl = this.gl, f = this.hdr ? gl.RGBA16F : gl.RGBA8, r = { w, h, fb: gl.createFramebuffer(), t: gl.createTexture() }; gl.bindTexture(gl.TEXTURE_2D, r.t); gl.texStorage2D(gl.TEXTURE_2D, o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f, w, h); this.par(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE); if (o.mips) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.t, 0);
    if (o.depth === 'tex') { r.d = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, r.d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); this.par(gl.TEXTURE_2D, gl.NEAREST, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, r.d, 0); }
    if (o.depth === 'rb') { r.d = gl.createRenderbuffer(); r.drb = 1; gl.bindRenderbuffer(gl.RENDERBUFFER, r.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r.d); }
    return r;
  }
  free(r) { if (!r) return; const gl = this.gl; gl.deleteFramebuffer(r.fb); if (r.t) gl.deleteTexture(r.t); if (r.d) r.drb ? gl.deleteRenderbuffer(r.d) : gl.deleteTexture(r.d); if (r.c) gl.deleteRenderbuffer(r.c); }
  resize() {
    const gl = this.gl, r = this.cv.getBoundingClientRect(), px = this.o.maxPixels || 2.3e6; const d = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(px / Math.max(1, r.width * r.height))) * this.scale; this.lite = this.scale < 0.7;
    const w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d)); if (w === this.w && h === this.h) return; this.w = this.cv.width = w; this.h = this.cv.height = h; this.aspect = w / h;
    [this.ms, this.sc, this.rf, this.hz, ...(this.bl || [])].forEach((x) => this.free(x));
    const n = Math.min(this.lite ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES)), f = this.hdr ? gl.RGBA16F : gl.RGBA8, m = this.ms = { fb: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer(), drb: 1 };
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.bindRenderbuffer(gl.RENDERBUFFER, m.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, m.c); gl.bindRenderbuffer(gl.RENDERBUFFER, m.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, m.d);
    this.sc = this.target(w, h, { depth: 'tex' }); this.rf = this.target(w >> 1, h >> 1, { depth: 'rb', mips: 1 }); this.hz = this.target(w >> 1, h >> 1); this.bl = []; for (let k = 1; k < 7 && h >> k > 6; k++) this.bl.push(this.target(w >> k, h >> k)); this.odd = false;
  }
  show(ids, instant) { let ch = false; for (const p of this.parts) { if (p.always || p.never) continue; const want = ids.has(p.parent || p.id); if (want !== p.on) { p.on = want; ch = true; if (want && !instant) { p.t = 0; p.flash = 0; } } if (instant) { p.t = want ? 1 : 0; p.flash = 0; } } if (ch) this.occ(); }
  turnCooler(crooked, instant) { if (this.tiltT === (crooked ? 1 : 0)) return; this.tiltT = crooked ? 1 : 0; if (instant) this.tilt = this.tiltT; this.occ(); }
  cam() {
    const f = 0.46, portrait = this.aspect < 0.95, need = portrait ? 31 : 32.5, dist = Math.max(need / Math.tan(f / 2) * 0.92, (portrait ? 27.5 : 30) / Math.tan(f / 2) / Math.max(0.2, this.aspect)) * this.zoom, c = [20.5, 23.6, 0];
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), eye = [c[0] + sy * cp * dist, c[1] + sp * dist, c[2] + cy * cp * dist]; this.eye = eye;
    const F = nrm(c.map((v, k) => v - eye[k])), R = nrm([-F[2], 0, F[0]]), U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const view = new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, eye), -dot(U, eye), dot(F, eye), 1]), n = 20, fr = 420, g = 1 / Math.tan(f / 2);
    const pr = new Float32Array([g / this.aspect, 0, 0, 0, 0, g, 0, 0, -this.shift[0], -this.shift[1], (fr + n) / (n - fr), -1, 0, 0, (2 * fr * n) / (n - fr), 0]); return mul(pr, view);
  }
  matrix(p) {
    const own = (q) => { const k = 1 - ease(Math.min(1, q.t)); return move(q.from[0] * k, q.from[1] * k, q.from[2] * k); }, cool = (q) => mul(mul(own(q), move(...q.pivot)), rot('z', (this.tilt * Math.PI) / 2));
    if (p.parent) { const q = this.by[p.parent], base = p.parent === 'cooler' ? cool(q) : own(q); return mul(mul(mul(base, move(...p.local)), AX_X), rot('z', this.spin * p.spin)); }
    return p.pivot ? cool(p) : own(p);
  }
  scene(vp, mirror) {
    const gl = this.gl, { p, u } = this.P.main, L = this.lightPos(); gl.useProgram(p); gl.bindVertexArray(this.vao);
    this.tx(0, gl.TEXTURE_3D, this.vol[0], u.uVA); this.tx(1, gl.TEXTURE_3D, this.vol[1], u.uVB); this.tx(2, gl.TEXTURE_3D, this.vol[2], u.uVC); this.tx(3, gl.TEXTURE_2D, this.tLed, u.uLed); this.tx(4, gl.TEXTURE_2D, this.tAtlas, u.uAtlas); this.tx(5, gl.TEXTURE_2D, mirror ? this.tAtlas : this.rf.t, u.uRefl);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform4fv(u.uL, L.p); gl.uniform3fv(u.uAx, L.a); gl.uniform3fv(u.uLC, this.lc); gl.uniform3fv(u.uKey, this.keyDir()); gl.uniform3fv(u.uKeyC, [0.5, 0.66, 1].map((v) => v * this.key)); gl.uniform3fv(u.uAmb, [0.5, 0.6, 0.85].map((v) => v * this.key * 0.13));
    const e = this.eye; gl.uniform3f(u.uEye, e[0], mirror ? -e[1] : e[1], e[2]); gl.uniform1f(u.uMirror, mirror ? 1 : 0); gl.uniform2f(u.uRes, this.w, this.h); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uLogo, 9); gl.uniform3f(u.uFlashC, 0.35, 0.75, 1.1);
    for (const q of this.parts) { if (!q.count || q.t <= 0 || (mirror && q.room) || (q.blur && !this.blurFans) || (q.solid && this.blurFans)) continue; const src = q.parent ? this.by[q.parent] : q; if (src.t <= 0) continue; gl.uniformMatrix4fv(u.uM, false, this.matrix(q)); gl.uniform1f(u.uSpin, q.spin ? this.spin * q.spin : 0); gl.uniform1f(u.uFlash, src.flash); gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, q.first * 4); }
  }
  pass(P, to, set) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : this.w, to ? to.h : this.h); gl.useProgram(P.p); set(P.u); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  step(dt) {
    const k = 1 - Math.exp(-dt * 5), s = 1 - Math.exp(-dt * 2.6); this.time += dt; this.yaw += (this.ty - this.yaw) * k; this.pitch += (this.tp - this.pitch) * k; this.tilt += (this.tiltT - this.tilt) * k; this.glass += (this.glassT - this.glass) * s; this.air += ((this.by.cooler.t >= 1 ? this.airT : 0) - this.air) * s; this.exp += (this.expT - this.exp) * s; this.key += (this.keyT - this.key) * s;
    this.shift = this.shift.map((v, j) => v + (this.tshift[j] - v) * k); for (let g = 0; g < GROUPS; g++) this.level[g] += (this.levelT[g] - this.level[g]) * s; this.spin = (this.spin + dt * this.fanSpeed) % (TAU * 100);
    for (const p of this.parts) { if (p.always || p.never) continue; if (p.on && p.t < 1) { p.t = Math.min(1, p.t + dt / 0.95); if (p.t >= 1) p.flash = 1; } else if (!p.on && p.t > 0) p.t = Math.max(0, p.t - dt / 0.5); p.flash = Math.max(0, p.flash - dt * 1.6); }
  }
  settle() { this.yaw = this.ty; this.pitch = this.tp; this.tilt = this.tiltT; this.glass = this.glassT; this.air = this.airT; this.exp = this.expT; this.key = this.keyT; this.shift = this.tshift.slice(); this.level = this.levelT.slice(); this.volLayer = 0; this.runVol(99); this.lights.blend = 1; for (const p of this.parts) if (!p.always && !p.never) { p.t = p.on ? 1 : 0; p.flash = 0; } }
  draw(dt) {
    const gl = this.gl; this.step(dt); this.lights.tick(this.time, dt, this.level, this.tint);
    const PW = [170, 130, 130, 105, 460, 460, 26, 0]; this.lc = new Float32Array(GROUPS * 3); this.lights.avg.forEach((c, g) => c.forEach((v, j) => (this.lc[g * 3 + j] = v * PW[g])));
    gl.bindTexture(gl.TEXTURE_2D, this.tLed); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N_LED, GROUPS, gl.RGBA, gl.UNSIGNED_BYTE, this.lights.px);
    this.runVol(this.o.small ? 3 : 6); const vp = this.cam(), mvp = mul(vp, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1);
    if (!this.lite || (this.odd = !this.odd)) { // the reflection in the desk; on a slow machine only in every second picture
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rf.fb); gl.viewport(0, 0, this.rf.w, this.rf.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.sceneMirror(mvp); gl.bindTexture(gl.TEXTURE_2D, this.rf.t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms.fb); gl.viewport(0, 0, this.w, this.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); this.scene(vp, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    // outlines
    gl.useProgram(this.P.line.p); gl.bindVertexArray(this.lvao); gl.uniformMatrix4fv(this.P.line.u.uVP, false, vp); gl.uniform1f(this.P.line.u.uTime, this.o.still ? 0 : this.time); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    for (const p of this.parts) { if (!p.box) continue; const a = p.never ? this.nextGlow || 0 : (1 - Math.min(1, p.t * 1.4)) * (this.ghost ?? 1); if (a < 0.01) continue; const c = p.never ? [1.6, 0.9, 0.25] : [0.05, 0.16, 0.26]; gl.uniform3f(this.P.line.u.uC, ...c); gl.uniform1f(this.P.line.u.uA, a); gl.drawArrays(gl.LINES, p.lf, p.lc); }
    if (this.air > 0.02) { // the two sets fade over while the cooler turns
      const u = this.P.line.u; gl.uniform1f(u.uTime, (this.o.still ? 0.4 : this.time) * 13);
      [[Math.max(0, this.tilt * 2 - 1), [1.0, 0.34, 0.06]], [Math.max(0, 1 - this.tilt * 2), [0.12, 0.5, 1.0]]].forEach(([a, c], k) => { if (a < 0.02) return; gl.uniform3f(u.uC, ...c); gl.uniform1f(u.uA, a * this.air * 1.15); gl.drawArrays(gl.LINES, ...this.airRange[k]); });
    }
    if (this.glass > 0.004) { const G = this.P.glass; gl.useProgram(G.p); gl.bindVertexArray(this.vao); gl.uniformMatrix4fv(G.u.uVP, false, vp); gl.uniformMatrix4fv(G.u.uM, false, move(-(1 - this.glass) * 30, 0, (1 - this.glass) * 6)); gl.uniform3f(G.u.uEye, ...this.eye); gl.uniform3fv(G.u.uKeyC, [0.5, 0.66, 1].map((v) => v * Math.max(0.35, this.key))); gl.uniform1f(G.u.uGA, Math.min(1, this.glass * 1.02)); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.TRIANGLES, this.pane.count, gl.UNSIGNED_INT, this.pane.first * 4); }
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sc.fb); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.evao);
    this.pass(this.P.haze, this.hz, (u) => { this.tx(0, gl.TEXTURE_2D, this.sc.d, u.uDepth); this.tx(1, gl.TEXTURE_3D, this.vol[0], u.uVA); this.tx(2, gl.TEXTURE_3D, this.vol[1], u.uVB); gl.uniform4fv(u.uL, this.lightPos().p); gl.uniform3fv(u.uLC, this.lc); gl.uniformMatrix4fv(u.uIVP, false, invert(vp)); gl.uniform3f(u.uEye, ...this.eye); gl.uniform1f(u.uSteps, this.o.small ? 9 : 14); });
    let src = this.sc; this.bl.forEach((b, k) => { this.pass(this.P.down, b, (u) => { this.tx(0, gl.TEXTURE_2D, src.t, u.uS); gl.uniform2f(u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(u.uFirst, k ? 0 : 1); }); src = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let k = this.bl.length - 1; k > 0; k--) this.pass(this.P.up, this.bl[k - 1], (u) => { this.tx(0, gl.TEXTURE_2D, this.bl[k].t, u.uS); gl.uniform2f(u.uPx, 1 / this.bl[k].w, 1 / this.bl[k].h); gl.uniform1f(u.uK, 0.85); }); gl.disable(gl.BLEND);
    this.pass(this.P.fin, null, (u) => { this.tx(0, gl.TEXTURE_2D, this.sc.t, u.uS); this.tx(1, gl.TEXTURE_2D, this.bl[0].t, u.uB); this.tx(2, gl.TEXTURE_2D, this.hz.t, u.uH); gl.uniform1f(u.uExp, this.exp); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uFade, 1); });
    gl.bindVertexArray(null); this.vp = vp;
  }
  sceneMirror(vp) { this.scene(vp, true); }
  project(p) { const m = this.vp, x = [0, 1, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); return [(x[0] / x[2]) * 0.5 + 0.5, 0.5 - (x[1] / x[2]) * 0.5]; }
}

return { Machine };
})();
{
// The stage: month dial, texts and what the machine does in each month.
const { Machine } = _engine;
const { PATTERNS } = _lights;

const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), still = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still');
const mine = JSON.parse($('#year').textContent), small = Math.min(innerWidth, innerHeight) < 500;
const ORDER = [['power'], ['cpu'], ['board'], ['storage'], ['memory1'], ['psu'], ['memory2'], ['card1'], ['cables'], ['card2'], ['cooler'], ['backfan', 'topfan', 'lowfan'], []];
const NAMES = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
const WHITE = [0.55, 0.75, 1], BLUE = [0.25, 0.5, 1], OCT = 10, NOV = 11, DEC = 12;
let year = mine, M = year.months, m = null, month = -1, crooked = false, dark = 0, darkIn = 0, pattern = 'Rainbow', count = 0; // dark: 0 not yet, 1 lights out, 2 back on
performance.mark('js');
// The still picture and the words come first; the engine starts right after they are on the screen.
if ($('#still')) await Promise.race([$('#still').decode().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
await new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 400); });
try { if (q.has('flat')) throw new Error('asked for'); m = new Machine($('#pc'), { small, still, keep: q.has('still'), least: small ? 0.38 : 0.5, maxPixels: small ? 1.1e6 : 2.3e6 }); } catch (e) { console.info('3D is off:', e.message); document.documentElement.classList.add('flat'); }
performance.mark('engine');

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const button = (cls, text, act) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = act; return b; };

// How bright everything is in month n (0 = before the year).
function light(n) {
  const L = [0, 0, 0, 0, 0, 0, 0, 0], T = [null, null, null, null, null, null, WHITE, WHITE];
  if (n >= 1) L[7] = 1;
  if (n >= 6) L[6] = 0.55;
  if (n >= 7) { L[3] = 0.1; T[3] = BLUE; }
  if (n >= 10) L[6] = 0.8;
  if (n >= 11) { L[1] = L[2] = 0.32; T[1] = T[2] = BLUE; L[3] = 0.16; }
  if (n >= 12) { L.fill(1); T[1] = T[2] = T[3] = null; L[6] = 0.75; }
  const out = n === OCT && dark === 1; if (out) L.fill(0);
  m.levelT = L; m.tint = T; m.keyT = out ? 0.09 : n === 0 ? 0.36 : n < 12 ? 0.62 + n * 0.02 : 0.2; m.expT = n === 0 ? 1.1 : n < 12 ? 1.75 : 1.0;
  m.fanSpeed = still ? 0 : n >= 12 ? 9 : n >= 11 ? 6 : 0; m.blurFans = n >= 11; m.nextGlow = n >= 13 ? 1 : 0; m.ghost = out ? 0.25 : n === 0 ? 1.4 : 1; m.glassT = n >= 1 ? 0 : 1; m.airT = n === NOV ? 1 : 0; m.o.still = still;
}

function go(n, instant) {
  n = Math.max(0, Math.min(M.length, n)); if (n === month) return; month = n; crooked = n === NOV && !!M[n - 1].cooler;
  dark = 0; darkIn = m && !still && n === OCT && M[n - 1].dark ? 2.8 : 0;
  if (m) {
    m.show(new Set(ORDER.slice(0, n).flat()), instant || still); light(n); m.turnCooler(crooked, instant || still); m.lights.set(pattern);
    const wide = innerWidth > 820 && innerWidth > innerHeight; m.tshift = q.has('square') ? [0, 0.085] : wide ? [0.3, 0.085] : [0, n ? 0.4 : 0.36]; m.zoom = wide || q.has('square') ? 1 : 1.02; if (instant || still) m.settle();
  } else if ($('#still')) $('#still').src = $('#still').dataset.stills.replace('{n}', n);
  text(); const d = $('#dial'); d.value = n; d.style.setProperty('--p', (n / M.length) * 100 + '%'); d.setAttribute('aria-valuetext', n ? `${NAMES[M[n - 1].key] || M[n - 1].key}: ${M[n - 1].part}` : 'Before the year');
  [...$('#ticks').children].forEach((t, i) => { t.className = i === n ? 'now' : i < n ? 'past' : ''; }); document.body.dataset.month = n;
}

function text() {
  const box = $('#links'), x = M[month - 1]; box.textContent = ''; $('#count').hidden = !x || !('classes' in x); if (!m && x) $('#count b').textContent = x.classes;
  if (!x) {
    $('#when').textContent = year.when || '2026'; $('#head').textContent = year.title; $('#txt').textContent = 'Every month added one part. Press the button.';
    box.append(button('go', 'Power on', () => { go(1); $('#dial').focus({ preventScroll: true }); })); if ($('#list')) { const a = el('a', 'quiet', 'Read it as a list'); a.href = '#list'; box.append(a); } return;
  }
  const lost = dark === 1 && x.dark, fixed = dark === 2 && x.dark, turned = x.cooler && !crooked;
  $('#when').textContent = NAMES[x.key] || x.key; $('#head').textContent = lost ? x.dark.part : x.part; $('#txt').textContent = lost ? x.dark.text : fixed ? x.dark.after : turned ? x.cooler.after : x.text + (!m || still ? (x.dark ? ` Then SOP goes silent for 34 hours. ${x.dark.after.replace('Back on. ', '')}` : '') : '');
  if (lost) { box.append(button('do', x.dark.button, () => { dark = 2; light(month); text(); refocus(); })); return; }
  if (x.cooler && crooked) box.append(button('do', x.cooler.button, () => { crooked = false; if (m) { m.turnCooler(false, still); if (still) m.settle(); } text(); refocus(); }));
  for (const [t, h] of x.links || []) { const a = el('a', '', t); a.href = h; a.target = '_blank'; a.rel = 'noopener'; box.append(a); }
  if (month === DEC && m) {
    const row = el('div', 'pats', ''); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Light pattern'); box.append(row);
    for (const n of Object.keys(PATTERNS)) { const b = button('', n, () => { pattern = n; m.lights.set(n); mark(); }); row.append(b); }
    const mark = () => [...row.children].forEach((b) => { const on = b.textContent === pattern; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); }); mark();
  }
}
const refocus = () => { const e = $('#links a,#links button'); e ? e.focus({ preventScroll: true }) : $('#dial').focus({ preventScroll: true }); };
function ticks() { $('#dial').max = M.length; $('#ticks').innerHTML = ['On', ...M.map((x) => x.key)].map((k, i) => `<li><span class="l">${k}</span><span class="s">${i === 0 ? '' : k === '2027' ? '’27' : k[0]}</span></li>`).join(''); }

// Put another year into the machine ("Build yours"), or this one again.
function load(y) { year = y || mine; M = year.months; document.body.classList.toggle('is-yours', !!y); ticks(); month = -1; count = 0; go(0); }
window.machine = { load, go, get year() { return year; }, get month() { return month; } };

$('#dial').addEventListener('input', (e) => go(+e.target.value));
ticks();
if (m) {
  const cv = $('#pc'); let drag = null;
  cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, m.ty, m.tp]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; m.ty = Math.max(-0.5, Math.min(1.35, drag[2] - (e.clientX - drag[0]) * 0.006)); if (e.pointerType === 'mouse') m.tp = Math.max(0.01, Math.min(0.6, drag[3] + (e.clientY - drag[1]) * 0.004)); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => (drag = null));
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); m = null; document.documentElement.classList.add('flat'); const k = month; month = -1; go(k); });
  let w = 0; new ResizeObserver(() => { if (!m) return; m.resize(); if (innerWidth === w) return; const first = !w; w = innerWidth; if (first) return; const k = month, c = crooked, b = dark; month = -1; go(k); crooked = c; dark = b; darkIn = 0; m.turnCooler(c, true); light(k); text(); }).observe(cv);
  if (q.has('yaw')) m.yaw = m.ty = +q.get('yaw'); if (q.has('pitch')) m.pitch = m.tp = +q.get('pitch'); if (q.has('p')) pattern = q.get('p');
}
go(+(q.get('m') || 0), q.has('m')); if (q.has('straight') && m) { crooked = false; m.turnCooler(false, true); m.settle(); text(); } if (q.has('dark') && m) { dark = 1; light(month); m.settle(); text(); }

if (m) {
  let last = performance.now(), seen = true, slow = 0, frames = 0, sum = 0, n = 0; new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe($('#pc'));
  const num = $('#count b');
  const frame = (dt) => {
    if (darkIn > 0 && (darkIn -= dt) <= 0) { dark = 1; light(month); text(); }
    count += (((month && M[month - 1].classes) || 0) - count) * Math.min(1, dt * 6); num.textContent = Math.round(count); m.draw(still ? 0.0001 : dt);
  };
  const tick = (now) => {
    if (!m) return; requestAnimationFrame(tick); if (!seen || document.hidden) { last = now; sum = n = slow = 0; return; }
    const real = (now - last) / 1000, dt = Math.min(0.05, real); last = now; frame(dt); frames++; window.__frames = frames;
    if (frames === 2) { document.documentElement.classList.add('live'); performance.mark('picture'); }
    if (!still && frames > 8 && real < 0.5) { // slower phone or PC: after two slow groups of 8 pictures in a row, fewer pixels, as many fewer as it is too slow
      sum += real; if (++n === 8) { const a = sum / 8; sum = n = 0; slow = a > 0.036 ? slow + 1 : 0; if (slow > 1 && m.scale > m.o.least) { m.scale = Math.max(m.o.least, m.scale * Math.max(0.6, Math.min(0.9, Math.sqrt(0.031 / a)))); slow = 0; m.resize(); } }
    }
  };
  if (still) { m.time = +(q.get('t') || 2.2); m.spin = 0.7; count = month ? M[month - 1].classes || 0 : 0; }
  window.__m = m; // for the test tools
  if (q.has('step')) { document.documentElement.classList.add('live'); window.__frames = 9; window.__go = go; window.__cooler = () => $('.do').click(); window.__step = frame; } // film mode: one picture at a time
  else requestAnimationFrame(tick);
}
}
