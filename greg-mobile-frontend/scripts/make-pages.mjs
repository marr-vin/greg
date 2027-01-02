// Makes the public web pages both stores ask for, from the same text the app shows. Run: npm run pages
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const legal = read('src/data/legal.json'), who = read(process.env.GREG_PUBLISHER ?? 'src/config/publisher.json'), out = process.argv[2] ?? 'web-pages';
if (!who.name || !/^\S+@\S+\.\S+$/.test(who.email ?? '')) { console.error('Fill in name and email in src/config/publisher.json first. The stores need both on these pages.'); process.exit(1); }
const safe = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), mail = `<a href="mailto:${safe(who.email)}">${safe(who.email)}</a>`;
const fill = (s) => safe(s).replaceAll('{publisher}', safe(who.name)).replaceAll('{email}', mail);
const PAGES = { privacy: 'Privacy policy', terms: 'Terms of use', 'delete-account': 'Delete your account', index: 'Help' };
const shell = (title, body) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(title)} | GREG</title>
<style>:root{color-scheme:light dark;--bg:#F7FAFC;--text:#183B56;--soft:#637587;--link:#2878A8}@media(prefers-color-scheme:dark){:root{--bg:#0B1C2B;--text:#fff;--soft:#A3B8C9;--link:#55C99A}}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 system-ui,sans-serif}main,nav{max-width:42rem;margin:auto;padding:1.25rem}nav{display:flex;flex-wrap:wrap;gap:.25rem 1.25rem}a{color:var(--link)}nav a{padding:.5rem 0}h1{font-size:2rem;line-height:1.2}h2{font-size:1.2rem;margin-top:2rem}small{color:var(--soft)}li{margin:.4rem 0}</style></head>
<body><nav aria-label="GREG">${Object.entries(PAGES).map(([f, t]) => `<a href="${f}.html">${t}</a>`).join('')}</nav><main>${body}</main></body></html>
`;
const doc = (d) => `<h1>${safe(d.title)}</h1><p><small>Last updated ${safe(legal.updated)}</small></p><p>${fill(d.intro)}</p>${d.sections.map((s) => `<h2>${safe(s.title)}</h2>${(s.body ?? []).map((p) => `<p>${fill(p)}</p>`).join('')}${s.list ? `<ul>${s.list.map((p) => `<li>${fill(p)}</li>`).join('')}</ul>` : ''}`).join('')}`;
mkdirSync(out, { recursive: true });
const write = (f, title, body) => writeFileSync(`${out}/${f}.html`, shell(title, body));
write('privacy', legal.privacy.title, doc(legal.privacy)); write('terms', legal.terms.title, doc(legal.terms)); write('delete-account', legal.deletion.title, doc(legal.deletion));
write('index', 'Help', `<h1>GREG help</h1><p>GREG is a car-care app for drivers in Ghana, published by ${safe(who.name)}.</p><p>Questions, problems and ideas are welcome at ${mail}. Tell us which phone you use and what happened.</p><h2>In an emergency</h2><p>GREG isn't an emergency service. Call 191 for the police, 192 for fire or 193 for an ambulance.</p>`);
console.log(`Made ${Object.keys(PAGES).length} pages in ${out}. Upload them, then put their address in "pages" in src/config/publisher.json.`);
