// One canvas holds every printed surface: board traces, card labels, stickers. Alpha below 1 means bare metal.
import { ATLAS } from './model.js';
export function drawAtlas(size = 2048) {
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
