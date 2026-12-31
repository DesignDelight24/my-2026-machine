// Everything below the machine: film, class cells, "Ask the year" and "Build yours".
const $ = (s) => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ---- the film: plays only while you can see it, and only if you did not stop it
{
  const film = $('#film'), b = $('#play'); let want = !calm, near = false; b.hidden = false;
  const set = () => { if (want && near) film.play().catch(() => {}); else film.pause(); b.textContent = want ? 'Pause' : 'Play'; };
  b.onclick = () => { want = !want; if (want) near = true; set(); };
  new IntersectionObserver((e) => { near = e[0].isIntersecting; set(); }, { threshold: 0.25 }).observe(film);
}

// ---- the 130 cells: one tab stop, arrow keys move inside
const cells = [...document.querySelectorAll('#cells a')], rows = cells.map((a) => ({ n: +a.dataset.n, title: a.dataset.t, date: a.dataset.d }));
{
  const name = $('#cell-name'), show = (a) => { if (a) name.textContent = a.getAttribute('aria-label'); };
  if (matchMedia('(hover: none)').matches) name.textContent = 'Tap a cell to open its class.';
  cells.forEach((a, k) => (a.tabIndex = k ? -1 : 0));
  $('#cells').addEventListener('pointerover', (e) => show(e.target.closest('a')));
  $('#cells').addEventListener('focusin', (e) => { show(e.target); cells.forEach((a) => (a.tabIndex = a === e.target ? 0 : -1)); });
  $('#cells').addEventListener('keydown', (e) => {
    const k = cells.indexOf(document.activeElement), top = cells[0].getBoundingClientRect().top, per = cells.findIndex((a) => a.getBoundingClientRect().top > top + 4);
    const to = { ArrowRight: k + 1, ArrowLeft: k - 1, ArrowDown: k + per, ArrowUp: k - per, Home: 0, End: cells.length - 1 }[e.key];
    if (to === undefined || k < 0) return; e.preventDefault(); (cells[to] || cells[k]).focus();
  });
}

// ---- ask the year
{
  const Y = rows.filter((r) => r.date.startsWith('2026')), day = (d) => new Date(d + 'T12:00:00Z'), nice = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
  const tally = (list, key, names) => { const m = new Map(names.map((n) => [n, 0])); for (const r of list) for (const k of [].concat(key(r))) if (m.has(k)) m.set(k, m.get(k) + 1); return [...m]; };
  const best = (b) => b.reduce((a, x) => (x[1] > a[1] ? x : a));
  const Q = {
    'Which month was busiest?': () => { const b = tally(Y, (r) => MONTHS[+r.date.slice(5, 7) - 1], MONTHS), x = best(b); return [`${x[0]}, with ${x[1]} classes.`, b]; },
    'What do I teach most?': () => { const T = ['Claude', 'Antigravity', 'Gemini', 'Ollama', 'ChatGPT', 'Shopify', 'Cursor'], b = tally(rows, (r) => T.filter((t) => r.title.includes(t)), T).sort((a, c) => c[1] - a[1]); return [`${b[0][0]}. It is in ${b[0][1]} of the 130 class titles.`, b]; },
    'Which weekday do I publish on?': () => { const W = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], b = tally(Y, (r) => W[(day(r.date).getUTCDay() + 6) % 7], W), x = best(b), end = b[5][1] + b[6][1]; return [`${x[0]}, with ${x[1]} classes. ${end} came out on a weekend.`, b]; },
    'What was the longest break?': () => { const d = [...new Set(Y.map((r) => r.date))].sort(); const g = d.slice(1).map((x, k) => [d[k], x, Math.round((day(x) - day(d[k])) / 864e5)]).sort((a, b) => b[2] - a[2]).slice(0, 5); return [`${g[0][2]} days, from ${nice(g[0][0])} to ${nice(g[0][1])}.`, g.map((x) => [`${nice(x[0])} to ${nice(x[1])}`, x[2]])]; },
    'How many on one day?': () => { const m = new Map(); for (const r of Y) m.set(r.date, (m.get(r.date) || 0) + 1); const b = [...m].sort((a, c) => c[1] - a[1]).slice(0, 5); return [`Up to ${b[0][1]}. That many classes are dated ${nice(b[0][0])}.`, b.map((x) => [nice(x[0]), x[1]])]; },
    // the next three were asked in Snowflake; the page only shows what it answered
    'Which words belong to each month?': () => { const by = Object.fromEntries(SNOW.months), first = (m) => by[m].split(',')[0]; return [`January’s word is “${first('2026-01')}”. September’s is “${first('2026-09')}”.`, MONTHS.map((n, k) => [n, by[`2026-${String(k + 1).padStart(2, '0')}`] || 'left out: its two classes share their pages with others']), 'Words that many classes of a month use and classes of other months mostly don’t. Pages change, and these are the words of December 31. ' + READ]; },
    'Which two classes are twins?': () => { const t = (n) => rows.find((r) => r.n === n).title.split(':')[0], [a, b] = SNOW.twins[0]; return [`“${t(a)}” and “${t(b)}”.`, SNOW.twins.map((x) => [`#${x[0]} and #${x[1]}`, Math.round(x[2] * 100)]), `The closest of ${SNOW.pairs.toLocaleString('en-US')} pairs. 100 would mean the same words in the same mix. Rare words count more. ${READ}`]; },
    'What was my longest streak?': () => { const end = (d) => new Date(+day(d) + 6 * 864e5).toISOString().slice(0, 10), r = SNOW.runs.map((x) => [`${nice(x[0])} to ${nice(end(x[1]))}`, x[2]]); return [`${r[0][1]} weeks in a row with a new class.`, r, `Weeks run from Monday to Sunday. Snowflake found the runs in the dates of ${Y.length} classes.`]; },
  }, SNOW = JSON.parse($('#snow').textContent), READ = `Snowflake went through ${SNOW.words.toLocaleString('en-US')} words on ${SNOW.pages} class pages.`;
  const box = $('#answer'), qs = $('#qs');
  const ask = (q) => {
    const [say, bars, from] = Q[q](), words = typeof bars[0][1] === 'string', max = Math.max(...bars.map((b) => b[1])); box.textContent = ''; box.append(el('p', 'say', say)); const t = el('dl', words ? 'bars words' : 'bars');
    for (const [k, v] of bars) { const r = el('div', v === max ? 'top' : ''); r.append(el('dt', '', k)); const d = el('dd'); if (!words) { const i = el('i'); i.style.width = (v / max) * 100 + '%'; i.setAttribute('aria-hidden', 'true'); d.append(i); } d.append(el('b', '', v)); r.append(d); t.append(r); }
    box.append(t); if (from) { const p = el('p', 'from', from + ' '), a = el('a', '', 'See the query'); a.href = 'https://github.com/DesignDelight24/my-2026-machine/blob/main/snowflake/year.sql'; a.target = '_blank'; a.rel = 'noopener'; p.append(a, '.'); box.append(p); }
    [...qs.children].forEach((b) => { const on = b.textContent === q; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); });
  };
  for (const q of Object.keys(Q)) { const b = el('button', '', q); b.type = 'button'; b.onclick = () => ask(q); qs.append(b); }
  ask(Object.keys(Q)[0]);
}

// ---- a Copy button for every prompt
for (const pre of document.querySelectorAll('pre[data-copy]')) {
  const b = el('button', 'copy-it', 'Copy the prompt'); b.type = 'button'; pre.before(b);
  b.onclick = async () => { try { await navigator.clipboard.writeText(pre.textContent.trim()); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(pre); b.textContent = 'Marked. Now press Ctrl or Cmd and C'; } setTimeout(() => (b.textContent = 'Copy the prompt'), 2500); };
}

// ---- build yours: the typed year lives in this browser only
{
  const KEY = 'my-year-machine', mine = JSON.parse($('#year').textContent), parts = mine.months.slice(0, 12), said = $('#said'), F = { part: $('#y-part'), text: $('#y-text'), link: $('#y-link') };
  let Y = { title: '', m: Array.from({ length: 12 }, () => ({})) }, now = 0;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.m) && s.m.length === 12) Y = s; } catch { /* a private window may refuse: then nothing is remembered */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(Y)); } catch { /* same */ } };
  const slots = $('#slots'), full = (x) => !!(x.part || x.text);
  const marks = () => [...slots.children].forEach((b, k) => { b.setAttribute('aria-pressed', k === now); b.className = (k === now ? 'on ' : '') + (full(Y.m[k]) ? 'full' : ''); b.setAttribute('aria-label', MONTHS[k] + (full(Y.m[k]) ? ', filled' : '')); });
  const open = (k) => { now = k; $('#y-month').textContent = MONTHS[k]; for (const f in F) F[f].value = Y.m[k][f] || ''; F.link.setCustomValidity(''); marks(); };
  MONTHS.forEach((n, k) => { const b = el('button', '', n.slice(0, 3)); b.type = 'button'; b.onclick = () => open(k); slots.append(b); });
  const safe = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
  for (const f in F) F[f].addEventListener('input', () => { Y.m[now][f] = F[f].value.trim(); F.link.setCustomValidity(F.link.value && !safe(F.link.value) ? 'Start the link with https://' : ''); marks(); keep(); });
  $('#y-title').value = Y.title || ''; $('#y-title').addEventListener('input', (e) => { Y.title = e.target.value.trim(); keep(); });
  const make = () => ({ title: Y.title || 'My 2026', when: ' ', months: parts.map((p, k) => { const x = Y.m[k], u = safe(x.link || ''); return { key: p.key, part: x.part || 'Still in the box', text: x.text || (x.part ? '' : `Nothing written down for ${MONTHS[k]} yet.`), links: u ? [['Open it', u]] : [] }; }) });
  const ready = () => { if (Y.m.some(full)) return true; said.textContent = 'Write down at least one month first.'; F.part.focus(); return false; };

  $('#form').addEventListener('submit', (e) => { e.preventDefault(); if (!ready()) return; window.machine.load(make()); $('#y-back').hidden = false; said.textContent = 'Your year is in the machine.'; $('#machine').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); document.querySelector('.stage .go')?.focus({ preventScroll: true }); });
  $('#y-back').onclick = () => { window.machine.load(null); $('#y-back').hidden = true; said.textContent = 'The machine shows my year again.'; };
  $('#y-clear').onclick = () => { if (!Y.title && !Y.m.some(full)) { said.textContent = 'There is nothing to clear.'; return; } const old = Y; Y = { title: '', m: Array.from({ length: 12 }, () => ({})) }; keep(); $('#y-title').value = ''; open(0); said.textContent = 'Cleared. '; const u = el('button', 'undo', 'Undo'); u.type = 'button'; u.onclick = () => { Y = old; keep(); $('#y-title').value = Y.title || ''; open(now); said.textContent = 'Your months are back.'; }; said.append(u); };
  // One file with everything in it: the engine, the style and the typed year. It needs no server and no internet.
  $('#y-save').onclick = async () => {
    if (!ready()) return; said.textContent = 'Packing …';
    try {
      const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.text(); }, [js, css] = await Promise.all([get($('#engine').src), $('#css') ? $('#css').textContent : get(document.querySelector('link[rel=stylesheet]').href)]);
      const y = make(), esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), data = JSON.stringify(y).replace(/</g, '\\u003c'), body = $('#stage-copy').innerHTML;
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(y.title)}</title><link rel="icon" href="data:,"><style>${css}</style></head><body class="is-yours"><main>${body}</main><script type="application/json" id="year">${data}<\/script><script type="module">${js.replace(/<\/script/gi, '<\\/script')}<\/script></body></html>`;
      const a = el('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'my-2026-machine.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); said.textContent = 'Saved as my-2026-machine.html. Open it in any browser.';
    } catch { said.textContent = 'Saving did not work. Check your connection and try again.'; }
  };
  open(0); $('#form').hidden = false;
}
