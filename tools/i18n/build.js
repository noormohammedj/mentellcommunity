#!/usr/bin/env node
/* Mentell world languages [v35, 2 Dec 2026]
   Builds /ja/ /zh/ /es/ /fr/ /de/ /ar/ from /en/index.html + tools/i18n/<lang>.json, and refreshes the language
   dropdown + hreflang links on all nine money pages, the manifests, sitemap.xml and the /jp/ /ch/ forwards.

   Run from the repo root after ANY change to /en/index.html:   node tools/i18n/build.js
   (Then check the "still English" list it prints. Change the English page, never the generated ones.)

   How the translation works: only the lines that the Hindi copy (/hi/) also translates are touched, so code is
   never translated. On those lines, text between tags, placeholder/aria-label/title/alt/content attributes,
   '...' strings and `...` template pieces are looked up in <lang>.json (exact English text -> translation).
   "__code" in <lang>.json holds exact replacements for the few code lines with words (month names etc.). */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const R = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const W = (f, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true }); fs.writeFileSync(path.join(ROOT, f), s); };
const SITE = 'https://mentell.co.in';

// every money page, in dropdown order
const PAGES = [
  { code: 'en', dir: 'en', name: 'English', hl: 'en' },
  { code: 'ta', dir: 'financial', name: 'Tanglish', hl: 'ta' },
  { code: 'hi', dir: 'hi', name: 'हिन्दी', hl: 'hi' },
  { code: 'es', dir: 'es', name: 'Español', hl: 'es', loc: 'es-ES', og: 'es_ES' },
  { code: 'fr', dir: 'fr', name: 'Français', hl: 'fr', loc: 'fr-FR', og: 'fr_FR' },
  { code: 'de', dir: 'de', name: 'Deutsch', hl: 'de', loc: 'de-DE', og: 'de_DE' },
  { code: 'ar', dir: 'ar', name: 'العربية', hl: 'ar', loc: 'ar', og: 'ar_AR', rtl: true },
  { code: 'zh', dir: 'zh', name: '中文', hl: 'zh-Hans', loc: 'zh-CN', og: 'zh_CN' },
  { code: 'ja', dir: 'ja', name: '日本語', hl: 'ja', loc: 'ja-JP', og: 'ja_JP' }
];
const NEW = PAGES.filter(p => p.loc);

function navHtml(cur) {
  return '<!--LANGS--><select id="langSel" aria-label="Language">' + PAGES.map(p =>
    `<option value="${p.code}" data-href="/${p.dir}/" lang="${p.hl}"${p.code === cur ? ' selected' : ''}>${p.name}</option>` +
    (p.code === 'ta' ? `<option value="ta-script" data-href="/${p.dir}/" lang="ta">தமிழ்</option>` : '')).join('') + '</select><!--/LANGS-->';
}
function hreflangHtml() {
  return '<!--HREFLANG-->\n' + PAGES.map(p => `<link rel="alternate" hreflang="${p.hl}" href="${SITE}/${p.dir}/"/>`).join('\n') +
    `\n<link rel="alternate" hreflang="x-default" href="${SITE}/en/"/>\n<!--/HREFLANG-->`;
}
function common(s, code) {
  // dropdown + hreflang (first run: replace the old 3-language block)
  s = s.replace(/<!--LANGS-->[\s\S]*?(<!--\/LANGS-->|(?=<\/nav>))/, navHtml(code));
  if (s.includes('<!--HREFLANG-->')) s = s.replace(/<!--HREFLANG-->[\s\S]*?<!--\/HREFLANG-->/, hreflangHtml());
  else s = s.replace(/(<link rel="alternate" hreflang="[^"]+" href="[^"]+"\/>\n)+/, hreflangHtml() + '\n');
  return s;
}

/* ---------- translation ---------- */
function diffLines() {   // line numbers of /en/ that /hi/ translates
  const d = execSync('diff hi/index.html en/index.html || true', { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 });
  const set = new Set();
  for (const m of d.matchAll(/^(\d+)(?:,(\d+))?[acd](\d+)(?:,(\d+))?$/gm)) { const a = +m[3], b = m[4] ? +m[4] : a; for (let i = a; i <= b; i++) set.add(i); }
  return set;
}
function translator(dict, miss) {
  const has = k => Object.prototype.hasOwnProperty.call(dict, k);
  function core(text) {                    // keep the spaces around, translate the middle
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    if (!m[2] || !/[A-Za-z]{2}/.test(m[2])) return text;
    if (has(m[2])) return m[1] + dict[m[2]] + m[3];
    miss.add(m[2]); return text;
  }
  function pieces(str) {                   // a string with ${...} and <tags>: translate the words between them
    if (has(str.trim())) return core(str);
    return str.split(/(\$\{(?:[^{}]|\{(?:[^{}]|\{[^}]*\})*\})*\}|<[^>]*>|\\n)/).map((x, i) => i % 2 ? x : core(x)).join('');
  }
  return function line(L) {
    // whole JS strings first, then whatever text is left between tags / in attributes
    L = L.replace(/`((?:[^`\\]|\\.)*)`/g, (all, c) => '`' + pieces(c) + '`');
    L = L.replace(/'((?:[^'\\]|\\.)*)'/g, (all, c) => /[A-Za-z]{2}/.test(c) && (has(c.trim()) || /[ <]/.test(c)) ? "'" + pieces(c) + "'" : all);
    L = L.replace(/"((?:[^"\\]|\\.)*)"/g, (all, c) => has(c.trim()) ? '"' + core(c) + '"' : all);
    L = L.replace(/((?:placeholder|aria-label|title|alt|content)=")([^"]+)(")/g, (all, a, c, b) => a + core(c) + b);
    L = L.replace(/>([^<>]+)</g, (all, c) => '>' + (/\$\{/.test(c) ? c : core(c)) + '<');
    return L;
  };
}

/* strings*.tsv: one line per English text: English<TAB>ja<TAB>zh<TAB>es<TAB>fr<TAB>de<TAB>ar ('-' = keep English) */
const TSV = {};
const COLS = ['ja', 'zh', 'es', 'fr', 'de', 'ar'];
for (const f of fs.readdirSync(__dirname).filter(f => /^strings.*\.(tsv|txt)$/.test(f)).sort()) {
  fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').forEach((row, n) => {
    if (!row.trim() || row.startsWith('#')) return;
    const c = row.split(/\t| ¦ /);
    if (c.length !== 7) throw new Error(`${f}:${n + 1}: ${c.length} columns, want 7: ${row.slice(0, 60)}`);
    COLS.forEach((l, i) => { const v = c[i + 1]; if (v === '-') return;
      if (/'|`|\$\{(?!r\.left)/.test(v) && !/\$\{r\.left\}/.test(c[0])) throw new Error(`${f}:${n + 1} ${l}: no ' or backtick in translations (use ’): ${v}`);
      (TSV[l] = TSV[l] || {})[c[0]] = v; });
  });
}
function buildLang(P) {
  const dict = Object.assign({}, TSV[P.code] || {});
  const file = path.join(__dirname, P.code + '.json');
  if (fs.existsSync(file)) Object.assign(dict, JSON.parse(fs.readFileSync(file, 'utf8')));
  if (!Object.keys(dict).length) { console.log(`- ${P.code}: no translations yet, skipped`); return; }
  const code = (dict.__code || []).slice();
  const miss = new Set();
  const tr = translator(dict, miss);
  const lines = diffLines();
  // + the word lists /hi/ leaves in English (loan, expense and habit names, cut buttons, phone hints, L24 texts)
  const DATA = /\bn:'|\bl:'|emiLabel:'|hint:'|^\s*wins:\[|^const MIND_WINS|'Stop':k===|inp\.placeholder = sel\.value|^const L24 = |data-tpay=/;
  // + lines that /hi/ also left in English but people read
  const EXTRA = /aria-label="What you get"|>How to do it<|id="tPlanTop"|aria-label="One tap save"|id="pdfInapp"|NEXT_LABEL\.body_mind =|data-stuck=|emiStuck\(l\)\) \?|too_many_orders\/\.test|too_many\/\.test\(String|#dashJars'\)\.innerHTML|Every month \$\{inr\(extra|EMI-free now<|When a bonus, raise|#iaSStep2|NEXT_LABEL\.join =|#recCopy'\)\.textContent = ok|Nights without drinks|Tap again to logout/;
  // never the PDF (its font has no Japanese/Chinese/Arabic letters: the PDF stays in English)
  const PDF = /\b(para|h2|row)\(|\bd\.text\(/;
  let L = R('en/index.html').split('\n').map((x, i) => (lines.has(i + 1) || DATA.test(x) || EXTRA.test(x)) && !PDF.test(x) ? tr(x) : x);
  let s = L.join('\n');
  // exact.txt: whole-page replacements for multi-line templates (English ¦ ja ¦ zh ¦ es ¦ fr ¦ de ¦ ar)
  const EX = fs.readFileSync(path.join(__dirname, 'exact.txt'), 'utf8').split('\n').filter(r => r.trim() && !r.startsWith('#')).map(r => r.split(' ¦ '));
  for (const c of EX.sort((a, b) => b[0].length - a[0].length)) {
    if (c.length !== 7) throw new Error('exact.txt: 7 columns, got ' + c.length + ': ' + c[0].slice(0, 50));
    const v = c[1 + COLS.indexOf(P.code)];
    if (v === '-') continue;
    if (!s.includes(c[0])) console.log(`  ! exact.txt: not found in the page: ${c[0].slice(0, 60)}`);
    s = s.split(c[0]).join(v);
  }
  // dates and durations in the page's own language
  const ML = {
    ja: "function monthsLabel(m){ const y=Math.floor(m/12), r=m%12; return (y? y+'年':'') + (r||!y? r+'か月':''); }",
    zh: "function monthsLabel(m){ const y=Math.floor(m/12), r=m%12; return (y? y+'年':'') + (r||!y? r+'个月':''); }",
    es: "function monthsLabel(m){ const y=Math.floor(m/12), r=m%12; return (y? y+(y===1?' año':' años'):'') + (y&&r?' y ':'') + (r||!y? r+(r===1?' mes':' meses'):''); }",
    fr: "function monthsLabel(m){ const y=Math.floor(m/12), r=m%12; return (y? y+(y===1?' an':' ans'):'') + (y&&r?' et ':'') + (r||!y? r+' mois':''); }",
    de: "function monthsLabel(m){ const y=Math.floor(m/12), r=m%12; return (y? y+(y===1?' Jahr':' Jahre'):'') + (y&&r?' und ':'') + (r||!y? r+(r===1?' Monat':' Monate'):''); }",
    ar: "function monthsLabel(m){ const y=Math.floor(m/12), r=m%12; const Y = y===1?'سنة واحدة':y===2?'سنتان':y<=10?y+' سنوات':y+' سنة'; const M = r===1?'شهر واحد':r===2?'شهران':r<=10?r+' أشهر':r+' شهرًا'; return (y? Y:'') + (y&&r?' و':'') + (r||!y? (r? M : '0 أشهر'):''); }"
  }[P.code];
  const F40 = { ja: '40年以上', zh: '40年以上', es: 'más de 40 años', fr: 'plus de 40 ans', de: 'über 40 Jahre', ar: 'أكثر من 40 سنة' }[P.code];
  code.push(
    [/^function monthsLabel\(m\)\{.*$/m, ML],
    [/^function dateIn\(m, capped\)\{.*$/m, `function dateIn(m, capped){ if (capped) return '${F40}'; const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()+m); return d.toLocaleDateString('${P.loc}', {month:'short', year:'numeric'}); }`],
    [/^function roadDate\(start, months\)\{.*$/m, `function roadDate(start, months){ const d = new Date((dayNum(start) + months*ROAD_DM)*864e5); return d.toLocaleDateString('${P.loc}', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'}); }`]);
  // exact code replacements (month names, units…): each must be found
  for (const [a, b] of code) {
    if (a instanceof RegExp) { if (!a.test(s)) throw new Error(`${P.code}: code line not found: ${a}`); s = s.replace(a, () => b); continue; }
    if (!s.includes(a)) throw new Error(`${P.code}: __code text not found: ${a.slice(0, 70)}`); s = s.split(a).join(b); }
  // page identity
  s = s.replace('<html lang="en">', `<html lang="${P.hl}"${P.rtl ? ' dir="rtl"' : ''}>`)
    .replace('/en/app.webmanifest', `/${P.dir}/app.webmanifest`)
    .replace(/(rel="canonical" href="|property="og:url" content="|"url":")https:\/\/mentell\.co\.in\/en\//g, `$1${SITE}/${P.dir}/`)
    .replace('content="en_US"', `content="${P.og}"`)
    .replace(/"inLanguage":"en"/, `"inLanguage":"${P.hl}"`)
    .replace(/data-lang="en"/g, `data-lang="${P.code}"`)
    .replace(/lang:'en'/g, `lang:'${P.code}'`)
    .replace(/MentellOffer\.reward\('en'/g, `MentellOffer.reward('${P.code}'`)
    .replace(/toLocaleDateString\('en-IN'/g, `toLocaleDateString('${P.loc}'`)
    .replace(/start_url":"\/en\//, `start_url":"/${P.dir}/`);
  s = common(s, P.code);
  // words for the shared scripts (intro, companion, today, kuruvi), loaded before them
  s = s.replace('<script src="/friends/friends.js', `<script src="/i18n/${P.code}.js?v=1"></script>\n<script src="/friends/friends.js`);
  s = s.replace('<!-- config BEFORE the GA tag', `<!-- GENERATED by tools/i18n/build.js from /en/index.html + tools/i18n/${P.code}.json. Do not edit this file: edit /en/ and the json, then run the build. -->\n<!-- config BEFORE the GA tag`);
  W(`${P.dir}/index.html`, s);
  // manifest
  const m = JSON.parse(R('en/app.webmanifest'));
  m.id = `/${P.dir}/`; m.start_url = `/${P.dir}/?utm_source=homescreen&utm_medium=pwa`; m.lang = P.hl; if (P.rtl) m.dir = 'rtl';
  if (dict.__manifest) Object.assign(m, dict.__manifest);
  W(`${P.dir}/app.webmanifest`, JSON.stringify(m, null, 2) + '\n');
  // what is still English (visible text only)
  const left = [...miss].filter(x => /[a-z]{3}/.test(x) && !/^(Mentell|Kuruvi|Noor|WhatsApp|PayPal|Razorpay|Chrome|Safari|Instagram|PDF|EMI|UPI|GPay|PhonePe|Paytm|OK|Facebook|iPhone)$/.test(x) && !/[{}=;]|=>|\(\)|\bconst\b|\bfunction\b|^[\w.#-]+$/.test(x));
  console.log(`- ${P.code}: ${P.dir}/index.html written, ${left.length} short texts left in English${left.length ? ':' : ''}`);
  left.slice(0, 40).forEach(x => console.log('    ' + JSON.stringify(x)));
  if (process.env.I18N_ALL) fs.writeFileSync(process.env.I18N_ALL, JSON.stringify([...miss].filter(x => /[a-z]{3} [a-z]{2,}/i.test(x) && !/=>|\bconst\b|\bfunction\b|==|[{}]|\$\(|\.\w+\(/.test(x)), null, 1));
  if (process.env.I18N_KEYS) fs.writeFileSync(process.env.I18N_KEYS, JSON.stringify(left, null, 1));
}

for (const P of NEW) buildLang(P);
for (const P of PAGES.filter(p => !p.loc)) W(`${P.dir}/index.html`, common(R(`${P.dir}/index.html`), P.code));

// /jp/ and /ch/ (what Noor first wrote) forward to the standard codes
for (const [from, to] of [['jp', 'ja'], ['ch', 'zh'], ['cn', 'zh'], ['sp', 'es']]) {
  W(`${from}/index.html`, `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/${to}/"><meta http-equiv="refresh" content="0;url=/${to}/"><script>location.replace('/${to}/'+location.search+location.hash)</script><title>Mentell</title></head><body><a href="/${to}/">Mentell</a></body></html>\n`);
}

// sitemap: one <url> per money page, each listing all its language versions
let sm = R('sitemap.xml');
const alts = PAGES.map(p => `    <xhtml:link rel="alternate" hreflang="${p.hl}" href="${SITE}/${p.dir}/"/>`).join('\n') + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/en/"/>`;
for (const P of PAGES) {
  const loc = `${SITE}/${P.dir}/`;
  const re = new RegExp(`  <url>\\s*<loc>${loc.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}</loc>[\\s\\S]*?</url>\\n`);
  const block = `  <url>\n    <loc>${loc}</loc>\n${alts}\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>\n`;
  sm = re.test(sm) ? sm.replace(re, block) : sm.replace('</urlset>', block + '</urlset>');
}
W('sitemap.xml', sm);
console.log('sitemap.xml, dropdowns, hreflang, /jp/ /ch/ forwards: done');
