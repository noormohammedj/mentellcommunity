// Renders the link-preview cards to /og/kuruvi-<lang>-v1.jpg (1200x630).
// Run from the repo root:  node tools/og-card/make.js
// When the card changes, bump the version in the file name (v1 -> v2) and in the pages' og:image,
// so WhatsApp and Facebook fetch the new picture instead of their cached one.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const VER = 'v1';
const TYPES = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.js': 'text/javascript' };

const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0, async () => {
  const port = server.address().port;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  fs.mkdirSync(path.join(ROOT, 'og'), { recursive: true });
  for (const lang of ['ta', 'en', 'hi']) {
    await page.goto(`http://localhost:${port}/tools/og-card/card.html?${lang}#${lang}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'og', `kuruvi-${lang}-${VER}.jpg`);
    await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
    console.log(out, fs.statSync(out).size, 'bytes');
  }
  await browser.close();
  server.close();
});
