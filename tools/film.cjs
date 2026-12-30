// node tools/film.cjs <out.mp4> <part 0..2>   films the year, one picture at a time (Intel chip). Three parts can run side by side.
const { browser } = require('F:/dva-academy/_build130_the_hall/tools/common130.cjs'), http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process'), ROOT = path.resolve(__dirname, '..'), [, , out, part = 0] = process.argv;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp4': 'video/mp4' }, FPS = 30;
// [seconds, month, yaw, pitch, cooler?]
const PLAN = [[[4.4, 10, 0.42, 0.12], [1.8, 10, 0.42, 0.12, 1]], [[2.8, 11, 0.36, 0.12], [2.8, 11, 0.36, 0.12, 1], [2.6, 12, 0.7, 0.12]], []][part];
const FIRST = [9, 10, 0][part];
const s = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'x' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  await browser('chip', async (b) => { const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); await p.goto(`http://127.0.0.1:${s.address().port}/?step&m=${FIRST}${+part === 2 ? '&straight' : ''}`); await p.waitForFunction('window.__step'); await p.evaluate(() => window.__m.settle());
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (const [sec, mo, yaw, pitch, turn] of PLAN) { await p.evaluate(([a, y, h, t]) => { window.__go(a); window.__m.ty = y; window.__m.tp = h; if (t) window.__cooler(); }, [mo, yaw, pitch, turn]); for (let k = 0; k < sec * FPS; k++) { await p.evaluate((d) => window.__step(d), 1 / FPS); ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 92 })); } }
    if (+part === 2) { // the page below, scrolled like a visitor would
      await p.evaluate(async () => { document.documentElement.style.scrollBehavior = 'auto'; for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); }); const H = await p.evaluate(() => document.querySelector('#yours').offsetTop + 80), N = 11 * FPS;
      for (let k = 0; k <= N; k++) { const u = k / N, y = (u * u * (3 - 2 * u) * 0.35 + u * 0.65) * H; await p.evaluate((y) => { scrollTo(0, y); if (scrollY < innerHeight) window.__step(1 / 30); }, y); ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 90 })); } }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r)); }, 100);
  s.close(); process.exit(0); });
