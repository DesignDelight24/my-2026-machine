// The renderer: plain WebGL2, no library.
import { Geo, STRIDE } from './geo.js';
import { buildModel } from './model.js';
import { drawAtlas } from './atlas.js';
import { Lights, N_LED, GROUPS } from './lights.js';
import * as S from './shaders.js';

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

export class Machine {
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
