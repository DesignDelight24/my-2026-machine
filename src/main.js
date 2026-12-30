import { Machine } from './engine.js';
import { PATTERNS } from './lights.js';

const $ = (q) => document.querySelector(q), q = new URLSearchParams(location.search), still = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still');
const year = await (await fetch(new URL('./year.json', import.meta.url))).json(), M = year.months, small = Math.min(innerWidth, innerHeight) < 500;
const ORDER = [['power'], ['cpu'], ['board'], ['storage'], ['memory1'], ['psu'], ['memory2'], ['card1'], ['cables'], ['card2'], ['cooler'], ['backfan', 'topfan', 'lowfan'], []];
const WHITE = [0.55, 0.75, 1], BLUE = [0.25, 0.5, 1];
performance.mark('js');
let m = null, month = -1, crooked = true, pattern = 'Rainbow', count = 0;
try { m = new Machine($('#pc'), { small, still, keep: q.has('still'), maxPixels: small ? 1.1e6 : 2.3e6 }); } catch (e) { console.warn('3D is off:', e.message); document.documentElement.classList.add('flat'); }

performance.mark('engine');
$('#ticks').innerHTML = ['On', ...M.map((x) => x.key)].map((k, i) => `<li><span class="l">${k}</span><span class="s">${i === 0 ? '' : k === '2027' ? '’27' : k[0]}</span></li>`).join('');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };

function light(n) { // how bright everything is in month n (0 = before the year)
  const L = [0, 0, 0, 0, 0, 0, 0, 0], T = [null, null, null, null, null, null, WHITE, WHITE];
  if (n >= 1) L[7] = 1; if (n >= 6) L[6] = 0.55; if (n >= 7) { L[3] = 0.1; T[3] = BLUE; } if (n >= 10) L[6] = 0.8; if (n >= 11) { L[1] = L[2] = 0.32; T[1] = T[2] = BLUE; L[3] = 0.16; }
  if (n >= 12) { L.fill(1); T[1] = T[2] = T[3] = null; L[6] = 0.75; }
  m.levelT = L; m.tint = T; m.keyT = n === 0 ? 0.36 : n < 12 ? 0.62 + n * 0.02 : 0.2; m.expT = n === 0 ? 1.1 : n < 12 ? 1.75 : 1.0; m.fanSpeed = still ? 0 : n >= 12 ? 9 : n >= 11 ? 6 : 0; m.blurFans = n >= 11; m.nextGlow = n >= 13 ? 1 : 0; m.ghost = n === 0 ? 1.4 : 1; m.glassT = n >= 1 ? 0 : 1; m.o.still = still;
}
function go(n, instant) {
  n = Math.max(0, Math.min(13, n)); if (n === month) return; const back = n < month; month = n;
  const on = new Set(ORDER.slice(0, n).flat()); if (n === 11) crooked = true; else if (n !== 11) crooked = false;
  if (m) { m.show(on, instant || still); light(n); m.turnCooler(crooked && n === 11, instant || still); m.lights.set(pattern); const wide = innerWidth > 820 && innerWidth > innerHeight; m.tshift = wide ? [0.3, 0.085] : [0, n ? 0.4 : 0.36]; m.zoom = wide ? 1 : 1.02; if (instant || still) m.settle(); }
  text(); const d = $('#dial'); d.value = n; d.style.setProperty('--p', (n / 13) * 100 + '%'); d.setAttribute('aria-valuetext', n ? `${M[n - 1].key}: ${M[n - 1].part}` : 'Before the year'); [...$('#ticks').children].forEach((t, i) => { t.className = i === n ? 'now' : i < n ? 'past' : ''; });
}
function text() {
  const box = $('#links'), x = M[month - 1]; box.textContent = '';
  if (!x) { $('#when').textContent = '2026'; $('#head').textContent = year.title; $('#txt').textContent = 'Every month added one part. Press the button.'; const b = el('button', 'go', 'Power on'); b.onclick = () => go(1); box.append(b); $('#count').hidden = true; return; }
  const full = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
  $('#when').textContent = full[x.key] || x.key; $('#head').textContent = x.part; $('#txt').textContent = x.cooler && !crooked ? 'Turned. The air now goes straight through to the back fan. Nobody had asked the AI which way the air flows.' : x.text;
  if (x.cooler && crooked) { const b = el('button', 'do', 'Turn the cooler'); b.onclick = () => { crooked = false; if (m) { m.turnCooler(false, still); } text(); }; box.append(b); }
  for (const [t, h] of x.links) { const a = el('a', '', t); a.href = h; a.target = '_blank'; a.rel = 'noopener'; box.append(a); }
  if (x.key === 'Dec') { const row = el('div', 'pats', ''); box.append(row); for (const n of Object.keys(PATTERNS)) { const b = el('button', n === pattern ? 'on' : '', n); b.setAttribute('aria-pressed', n === pattern); b.onclick = () => { pattern = n; m && m.lights.set(n); text(); }; row.append(b); } }
  $('#count').hidden = false;
}
$('#dial').addEventListener('input', (e) => go(+e.target.value));
if (m) {
  const cv = $('#pc'); let drag = null;
  cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, m.ty, m.tp]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; m.ty = Math.max(-0.5, Math.min(1.35, drag[2] - (e.clientX - drag[0]) * 0.006)); if (e.pointerType === 'mouse') m.tp = Math.max(0.01, Math.min(0.6, drag[3] + (e.clientY - drag[1]) * 0.004)); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => (drag = null));
  new ResizeObserver(() => { m.resize(); const k = month; month = -1; go(k); }).observe(cv);
  if (q.has('yaw')) m.yaw = m.ty = +q.get('yaw'); if (q.has('pitch')) m.pitch = m.tp = +q.get('pitch'); if (q.has('p')) pattern = q.get('p');
}
go(+(q.get('m') || 0), q.has('m')); if (q.has('straight') && m) { crooked = false; m.turnCooler(false, true); m.settle(); text(); }
if (m) {
  let last = performance.now(), seen = true, slow = 0, frames = 0; new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe($('#pc'));
  const num = $('#count b');
  if (q.has('step')) { window.__go = go; window.__cooler = () => document.querySelector('.do').click(); window.__step = (dt) => { count += ((month ? M[month - 1].classes : 0) - count) * Math.min(1, dt * 6); num.textContent = Math.round(count); m.draw(dt); }; window.__frames = 9; window.__m = m; } // film mode: one picture at a time
  const tick = (now) => {
    requestAnimationFrame(tick); if (!seen || document.hidden) { last = now; return; } const dt = Math.min(0.05, (now - last) / 1000); last = now; frames++;
    const goal = month ? M[month - 1].classes : 0; count += (goal - count) * Math.min(1, dt * 6); num.textContent = Math.round(count);
    m.draw(still ? 0.0001 : dt); window.__frames = frames; if (frames < 4) performance.mark('frame' + frames);
    if (!still) { slow = slow * 0.95 + (dt > 0.03 ? 0.05 : 0); if (slow > 0.6 && frames > 60 && m.scale > 0.55) { m.scale *= 0.85; slow = 0; m.resize(); } } // slower machine: fewer pixels
  };
  if (still) { m.time = +(q.get('t') || 2.2); m.spin = 0.7; count = month ? M[month - 1].classes : 0; } window.__m = m; if (!q.has('step')) requestAnimationFrame(tick);
}
