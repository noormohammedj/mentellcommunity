// Shared test helpers: a tiny static server for the repo and a Playwright loader.
// No npm install needed: uses the Playwright that is installed on the machine.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = path.join(ROOT, p);
      if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, base: 'http://localhost:' + srv.address().port }));
  });
}

function playwright() {
  try { return require('playwright'); } catch (e) {}
  const g = execSync('npm root -g').toString().trim();
  return require(path.join(g, 'playwright'));
}

// Walk the Tamil money flow from the welcome screen to `until` (a screen name). Returns the screens seen
// and whether a name / WhatsApp box was visible on any screen before 'stand'.
async function walk(page, until) {
  if (await page.locator('.kr-skip').isVisible().catch(() => false)) await page.click('.kr-skip');
  await page.waitForTimeout(200);
  await page.click('#wStart');
  const seen = []; let askedEarly = false;
  for (let k = 0; k < 20; k++) {
    await page.waitForTimeout(150);
    const s = await page.evaluate(() => document.querySelector('.scr.on').dataset.s);
    seen.push(s);
    if (s === until) break;
    if (s !== 'paywall' && s !== 'stand') {
      const vis = await page.evaluate(() => [...document.querySelectorAll('.scr.on input')].some(i => i.offsetParent && /name|tel/.test((i.autocomplete || '') + (i.type || ''))));
      if (vis) askedEarly = true;
    }
    if (s === 'emis' && !(await page.locator('#emiList .card').count())) { await page.locator('#emiTypes button').first().click(); await page.locator('#emiTypes button').nth(1).click(); }
    if (s === 'habits') { const t = page.locator('#habitTiles button, .scr.on .tile'); const n = await t.count(); for (let i = 0; i < Math.min(2, n); i++) await t.nth(i).click(); }
    await page.click('#next');
  }
  return { seen, askedEarly };
}

async function openMoney(browser, base, query) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata', locale: 'en-IN' });
  const page = await ctx.newPage();
  const calls = [];
  // Never touch the real database, GA or CDNs from a test: record what WOULD be sent and answer locally.
  await page.route(/supabase\.co/, async r => {
    const req = r.request(); let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch (e) {}
    calls.push({ url: req.url(), body });
    await r.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
  });
  await page.route(/googletagmanager|google-analytics|script\.google|jsdelivr|cdnjs|fonts\.(googleapis|gstatic)|checkout\.razorpay/, r => r.abort());
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '/financial/' + (query || ''));
  await page.waitForTimeout(400);
  return { ctx, page, calls, errors };
}

module.exports = { ROOT, serve, playwright, walk, openMoney };
