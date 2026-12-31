// The stage: month dial, texts and what the machine does in each month.
import { Machine } from './engine.js';
import { PATTERNS } from './lights.js';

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
