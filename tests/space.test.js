// 22 Dec 2026: no dead space at the bottom of any step, on a phone or a laptop, and the footer links stay tappable.
const test = require('node:test');
const assert = require('node:assert');
const { serve, playwright } = require('./helpers');
let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

for (const dir of ['financial', 'en', 'ar']) for (const [w, h] of [[360, 640], [390, 844], [1440, 900]]) {
  test(`/${dir}/ ${w}x${h}: every step ends right after its content`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Kolkata', locale: 'en-IN' });
    const page = await ctx.newPage();
    await page.route(/supabase|googletag|script\.google|jsdelivr|razorpay|paypal|wa\.me/, r => r.abort());
    await page.goto(`${base}/${dir}/?paymock=paid`); await page.waitForTimeout(300);
    if (await page.locator('.kr-skip').isVisible().catch(() => false)) await page.click('.kr-skip');
    const seen = [];
    for (let k = 0; k < 12; k++) {
      await page.waitForTimeout(150);
      const m = await page.evaluate(() => {
        window.scrollTo(0, 1e6);
        const links = [...document.querySelectorAll('footer a')], last = links[links.length - 1].getBoundingClientRect(), bar = document.querySelector('nav.bar').getBoundingClientRect();
        const s = document.querySelector('.scr.on').getBoundingClientRect(), f = document.querySelector('footer').getBoundingClientRect(), doc = document.documentElement;
        const r = { s: document.querySelector('.scr.on').dataset.s, under: (bar.height ? bar.top : innerHeight) - last.bottom, between: f.top - s.bottom, tall: doc.scrollHeight > innerHeight + 1, over: doc.scrollWidth - innerWidth,
          tap: document.elementFromPoint(last.x + last.width / 2, last.y + last.height / 2) === links[links.length - 1] };
        window.scrollTo(0, 0); return r;
      });
      seen.push(m.s);
      assert.ok(m.tap, m.s + ': last footer link is tappable');
      assert.ok(m.under >= 0 && m.under <= 40, `${m.s}: ${Math.round(m.under)} px under the footer links`);
      if (m.tall) assert.ok(m.between <= 40, `${m.s}: ${Math.round(m.between)} px between content and footer`);
      assert.strictEqual(m.over, 0, m.s + ': no sideways scroll');
      if (m.s === 'paywall') break;
      if (m.s === 'welcome') { await page.click('#wStart'); continue; }
      if (m.s === 'emis') await page.locator('#emiTypes button').first().click();
      if (m.s === 'salary') assert.match(await page.textContent('#salShare'), /\d+ ?%/);
      if (m.s === 'habits') await page.locator('#habitTiles button, .scr.on .tile').nth(1).click();
      await page.click('#next');
    }
    assert.strictEqual(seen[seen.length - 1], 'paywall');
    await ctx.close();
  });
}
