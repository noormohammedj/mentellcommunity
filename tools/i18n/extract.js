// Lists the English text segments of /en/index.html that the Hindi copy translates (lines that differ between en and hi).
const fs = require('fs');
const en = fs.readFileSync('en/index.html', 'utf8').split('\n');
const hi = fs.readFileSync('hi/index.html', 'utf8').split('\n');
const {execSync} = require('child_process');
const diff = execSync('diff hi/index.html en/index.html || true', {encoding:'utf8', maxBuffer: 1e8});
const lines = new Set();
for (const m of diff.matchAll(/^(\d+)(?:,(\d+))?[acd](\d+)(?:,(\d+))?$/gm)) { const a = +m[3], b = m[4] ? +m[4] : a; for (let i = a; i <= b; i++) lines.add(i); }
const segs = new Map();
function add(s, ln){ s = s.trim(); if (!/[A-Za-z]{2}/.test(s)) return; if (!/[a-z]/.test(s)) return;
  if (/^[#.\[][\w-]/.test(s) || /^https?:/.test(s) || /^[\w-]+$/.test(s) && !/^[A-Z][a-z]+$/.test(s)) return;
  if (!segs.has(s)) segs.set(s, ln); }
for (const ln of [...lines].sort((a,b)=>a-b)) {
  const L = en[ln-1]; if (L == null) continue;
  for (const m of L.matchAll(/>([^<>]+)</g)) add(m[1].replace(/\$\{[^}]*\}/g,'\u0000').split('\u0000').join('|') , ln);
  for (const m of L.matchAll(/(?:placeholder|aria-label|title|alt|content)="([^"]+)"/g)) add(m[1], ln);
  for (const m of L.matchAll(/'((?:[^'\\]|\\.)*)'/g)) add(m[1], ln);
  for (const m of L.matchAll(/`((?:[^`\\]|\\.)*)`/g)) m[1].split(/\$\{(?:[^{}]|\{[^}]*\})*\}/).forEach(p=>p.split(/<[^>]*>/).forEach(q=>add(q, ln)));
}
fs.writeFileSync('tools/i18n/segments.json', JSON.stringify([...segs.keys()], null, 1));
console.log(lines.size, 'lines', segs.size, 'segments', [...segs.keys()].join('').length, 'chars');
