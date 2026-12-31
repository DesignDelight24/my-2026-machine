// node tools/build.mjs   src/*.js -> dist/machine.js (one file), src/page.html + the data -> index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---- one script: every module becomes a function that returns its exports
const pack = (name, last) => {
  const out = []; let js = read(`src/${name}.js`);
  js = js.replace(/^import \* as (\w+) from '\.\/(\w+)\.js';$/gm, 'const $1 = _$2;').replace(/^import (\{[^}]+\}) from '\.\/(\w+)\.js';$/gm, 'const $1 = _$2;');
  js = js.replace(/^export (const|class|function) (\w+)/gm, (_, k, n) => { out.push(n); return `${k} ${n}`; });
  if (/^(import|export) /m.test(js)) throw new Error(`${name}.js has an import or export this tool does not know`);
  return last ? `{\n${js}}\n` : `const _${name} = (() => {\n${js}\nreturn { ${out.join(', ')} };\n})();\n`;
};
const ORDER = ['geo', 'model', 'atlas', 'lights', 'shaders', 'engine'];
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist/machine.js'), '// Made by tools/build.mjs from src/. Edit the files there.\n' + ORDER.map((n) => pack(n)).join('') + pack('main', true));

// ---- the page: the list is real HTML, so it works without scripts
const year = JSON.parse(read('src/year.json')), classes = JSON.parse(read('src/classes.json'));
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const nice = (d) => `${FULL[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`;
const link = ([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
const cells = classes.map(([n, t, d, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener" class="m${d < '2026' ? 0 : +d.slice(5, 7)}" data-n="${n}" data-d="${d}" data-t="${esc(t)}" aria-label="${esc(`#${n} ${t}, ${nice(d)}`)}"></a></li>`).join('\n');
const months = year.months.map((m, k) => `<li><h3>${k < 12 ? FULL[k] : m.key}</h3><p class="part">${esc(m.part)}</p><div><p>${esc(m.text)}</p>${m.links.length ? `<p class="go-to">${[...m.links, ...(m.more || [])].map(link).join('\n')}</p>` : ''}</div></li>`).join('\n');
let html = read('src/page.html');
const stage = html.split('<!--stage-->')[1].split('<!--/stage-->')[0].replace(/<img id="still"[^>]*>/, '').replace(/<a class="quiet".*?<\/a>/, '').trim();
html = html.replace('{{CELLS}}', () => cells).replace('{{MONTHS}}', () => months).replace('{{YEAR}}', () => JSON.stringify(year).replace(/</g, '\\u003c')).replace('{{SNOW}}', () => JSON.stringify(JSON.parse(read('snowflake/results.json'))));
html = html.replace('<script type="application/json" id="year">', () => `<template id="stage-copy">${stage}</template>\n<script type="application/json" id="year">`);
if (html.includes('{{')) throw new Error('a placeholder is still open');
fs.writeFileSync(path.join(ROOT, 'index.html'), html);
console.log(`index.html ${Math.round(html.length / 1024)} KB, dist/machine.js ${Math.round(fs.statSync(path.join(ROOT, 'dist/machine.js')).size / 1024)} KB, ${classes.length} classes, ${year.months.length} months`);
