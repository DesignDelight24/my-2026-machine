// The browser of the tests. Normal case: Playwright (npm install, npx playwright install). MACHINE_BROWSER can name a helper of your own with the same call;
// mine picks the graphics chip that is not busy with other work.
const own = process.env.MACHINE_BROWSER;
async function browser(kind, work, seconds = 240) {
  const pw = require('playwright'), engine = kind === 'webkit' || kind === 'firefox' ? kind : 'chromium', b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--ignore-gpu-blocklist'] : [] });
  const stop = setTimeout(() => { console.error('stopped after ' + seconds + ' s'); process.exit(3); }, seconds * 1000);
  try { return await work(b); } finally { clearTimeout(stop); await b.close(); }
}
module.exports = { browser: own ? require(own).browser : browser };
