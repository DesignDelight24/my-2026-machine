// The PC, measured by eye from photos and video of the real one. Simplified, not to scale in every detail.
import { Geo, PAT, hex } from './geo.js';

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
export const ATLAS = inset({ board: [0, 0, 0.5, 1], card1: [0.5, 0.875, 1, 1], card2: [0.5, 0.75, 1, 0.875], gpcb: [0.5, 0.5, 1, 0.75], psu: [0.5, 0.375, 0.75, 0.5], drive: [0.75, 0.375, 1, 0.5], cpu: [0.5, 0.25, 0.625, 0.375], back: [0.5, 0, 1, 0.25] });

export function fan(size, R, hub, group, n = 7, square = true) {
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

export function buildModel() {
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
