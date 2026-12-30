// node tools/shot.cjs <outdir> "name|query|w|h" ...   pictures of the page, drawn on the built-in Intel chip
const { browser } = require('F:/dva-academy/_build130_the_hall/tools/common130.cjs'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const [, , out, ...jobs] = process.argv; fs.mkdirSync(out, { recursive: true });
const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (T[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const base = `http://127.0.0.1:${s.address().port}/`;
  await browser('chip', async (b) => { for (const j of jobs) { const [name, query, w = 1440, h = 810] = j.split('|'); const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +w < 500 ? 2 : 1 }), p = await c.newPage(); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(name, m.type(), m.text().slice(0, 900))); p.on('pageerror', (e) => console.log(name, 'ERROR', e.message.slice(0, 900)));
    await p.goto(base + '?still&' + query); await p.waitForFunction('window.__frames>2||document.documentElement.classList.contains("flat")', null, { timeout: 40000 }).catch(() => console.log(name, 'no frames')); await p.waitForTimeout(700); await p.screenshot({ path: path.join(out, name + '.png') }); await c.close(); } }, 110);
  s.close(); process.exit(0); });
