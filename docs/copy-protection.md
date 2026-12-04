# Protecting Mentell from being copied

Plain-language summary of what we can and can't stop, and what we've done.

## The honest reality

Mentell's website is **public**. Any public web page sends its HTML, CSS and
JavaScript to the visitor's browser — that's how the web works. So:

- **We cannot stop a person** from opening the site, copying the page source,
  and pasting it into Claude or GPT to rebuild a lookalike. No tool prevents
  this. Browser-code "obfuscators" only slow a reader down for a few minutes;
  an AI un-scrambles them easily, and on our site they would also break SEO and
  the Razorpay/Supabase payment flow. (We reviewed the `bla-agents` tool for
  this and chose **not** to deploy it — see the thread.)
- **We can make a copy worth much less** by protecting the things a copycat
  actually can't clone from the page: our **data**, our **brand/name**, and the
  server-side logic.

Think of it as locking the valuables, not trying to make the shop invisible.

## What's in place / being done (code)

1. **AI crawlers blocked** — `robots.txt` now tells training and dataset bots
   (GPTBot, ClaudeBot, Google-Extended, CCBot, PerplexityBot, Bytespider, and
   others) to stay out, while keeping Google and Bing search fully allowed.
   This stops well-behaved bots from vacuuming the site into model training and
   answer engines. It does **not** stop a human who pastes a page in by hand.
2. **Data locked with RLS** — see [`../supabase/audit/`](../supabase/audit/).
   The public key in the site is harmless only if Row-Level Security is on for
   every data table. Run the audit and close any gaps. This is the single most
   important protection: it stops anyone scraping leads/buyers via the key.
3. **Android app** — the app is native Java and release builds already use
   **R8/ProGuard** (code shrinking + obfuscation) and **Play App Signing**
   (`android/app/build.gradle`). Its logic is already hard to read and the APK
   can't be re-signed as "you". Nothing more needed here.

## What you (Noor) should do — not code

4. **Trademark "Mentell" + copyright the Kuruvi mascot.** This is the real,
   enforceable wall against copycats. A registered trademark lets you get a
   lookalike app pulled from the Play Store / taken off a domain. File the word
   mark "Mentell" (and the Kuruvi character) in India (IP India / a trademark
   agent). Cheap relative to its value.
5. **Put Cloudflare in front of the domain.** The site is on GitHub Pages, which
   can't block bots or add security headers on its own. Pointing `mentell.co.in`
   through Cloudflare (free plan) lets you turn on:
   - **Block AI Scrapers and Crawlers** (one toggle — catches bots that ignore
     robots.txt),
   - **Bot Fight Mode** / rate limiting (stops mass automated scraping),
   - an `X-Robots-Tag: noai, noimageai` response header.
   This is a DNS change on your domain + Cloudflare account; no repo change.

## What can't be prevented (say it plainly)

- A determined human copying the look and rebuilding it with an AI.
- Screenshots, re-typing visible text, mimicking the design.

Those are fought with **brand, trademark, community and speed**, not code. Our
moat is the Kuruvi idea, the Tamil-first voice, 150+ real buyers, and that we
keep shipping — none of which a copycat gets from the page source.
