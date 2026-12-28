#!/usr/bin/env node
// 웹툰 장 검사.  node check.mjs <project 폴더> [--type 독백형|대화형|장면형|안내형] [--shots <폴더>]
// 오류가 있으면 종료 코드 1. 경고는 알려주기만 한다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [dir, ...rest] = process.argv.slice(2);
const opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined);
if (!dir) { console.error('project 폴더를 지정하세요.'); process.exit(2); }
const TYPES = { 독백형: { cuts: [3, 5], blank: [45, 55] }, 대화형: { cuts: [5, 7], blank: [35, 40] }, 장면형: { cuts: [7, 9], blank: [12, 25] }, 안내형: { cuts: [5, 7], blank: [20, 35] } };
const type = opt('--type'), shots = opt('--shots');
if (type && !TYPES[type]) { console.error(`유형은 ${Object.keys(TYPES).join(', ')} 중 하나입니다.`); process.exit(2); }

const index = JSON.parse(fs.readFileSync(path.join(dir, 'canvas.json'), 'utf8'));
const files = index.order.filter((f) => (index.boards[f].page ?? 'toon') === 'toon');
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1000, height: 8000 } });
const errors = [], warnings = [], ids = {}, totals = { cuts: 0, blank: 0, names: 0, big: 0 };
let fontsMissing = false;
if (shots) fs.mkdirSync(shots, { recursive: true });

for (const [n, file] of files.entries()) {
  const where = `${n + 1}장`;
  const html = fs.readFileSync(path.join(dir, file), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<\/?(x-dc|helmet)>/g, '');
  await tab.setContent(html, { waitUntil: 'networkidle' }).catch(() => {});
  const seen = await tab.evaluate(async () => {
    await document.fonts.ready;
    const root = document.querySelector('[data-page]'), o = root.getBoundingClientRect();
    const box = (el) => { const b = el.getBoundingClientRect(); return { x: b.left - o.left, y: b.top - o.top, r: b.right - o.left, b: b.bottom - o.top }; };
    const texts = [...root.querySelectorAll('[data-text]')].map((el) => {
      const range = document.createRange(); range.selectNodeContents(el);
      const host = el.closest('[data-kind]');
      return { kind: host.dataset.kind, shape: host.dataset.shape, size: parseFloat(getComputedStyle(el).fontSize), rows: el.innerText.split('\n'), ...(() => { const b = range.getBoundingClientRect(); return { x: b.left - o.left, y: b.top - o.top, r: b.right - o.left, b: b.bottom - o.top }; })(), host: [...root.querySelectorAll('[data-kind]')].indexOf(host) };
    });
    const loose = [...root.querySelectorAll('*')].filter((el) => !el.closest('[data-text]') && !el.closest('[data-picture-slot]') && [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))
      .map((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), text: el.textContent.trim() }));
    const parts = [...root.querySelectorAll('[data-kind]')].map((el, i) => ({ i, kind: el.dataset.kind, id: el.dataset.id, empty: !!el.querySelector('[data-picture-slot]') && !el.querySelector('img'), ...box(el) }));
    return { w: o.width, h: o.height, texts, loose, parts, fonts: document.fonts.size };
  });
  if (!seen.fonts) fontsMissing = true;
  if (seen.w !== 1000 || seen.h !== 8000) errors.push(`${where}: 크기가 ${seen.w}×${seen.h}입니다. 1000×8000이어야 합니다.`);
  const say = (t) => `"${t.rows.join(' / ')}"`;
  for (const t of seen.texts) {
    if (t.size < 30) errors.push(`${where}: 글자가 ${t.size}px입니다. 30px 이상이어야 합니다. ${say(t)}`);
    if (t.kind === 'talk' && t.rows.length > 3) errors.push(`${where}: 풍선이 ${t.rows.length}줄입니다. 3줄까지입니다. ${say(t)}`);
    if (t.kind === 'talk' && t.rows.some((s) => [...s].length > 14)) errors.push(`${where}: 한 줄이 14자를 넘습니다. ${say(t)}`);
    if (t.y < 0 || t.b > 8000 || t.x < 0 || t.r > 1000) errors.push(`${where}: 글자가 장 밖으로 나갑니다. ${say(t)}`);
  }
  for (const t of seen.loose) if (t.size < 30) errors.push(`${where}: 소품 글자가 ${t.size}px입니다. "${t.text}"`);
  // 글자끼리, 그리고 뒤에 온 풍선·상자가 앞 글자를 덮는지
  for (const t of seen.texts) for (const p of seen.parts) {
    if (p.i <= t.host) continue;
    const over = Math.min(t.r, p.r) - Math.max(t.x, p.x) > 4 && Math.min(t.b, p.b) - Math.max(t.y, p.y) > 4;
    if (over) errors.push(`${where}: 글자가 가려집니다. ${say(t)} 위에 ${p.id ?? p.kind}`);
  }
  for (const p of seen.parts) if (p.kind !== 'sfx' && (p.y < 0 || p.b > 8000)) errors.push(`${where}: ${p.id ?? p.kind} 부품이 장 경계에서 잘립니다(${Math.round(p.y)}~${Math.round(p.b)}).`);
  for (const p of seen.parts.filter((p) => p.kind === 'panel')) (ids[p.id] ??= []).push({ where, empty: p.empty });
  const used = new Uint8Array(8000);
  for (const p of seen.parts) used.fill(1, Math.max(0, Math.round(p.y)), Math.min(8000, Math.round(p.b)));
  const cuts = seen.parts.filter((p) => p.kind === 'panel').length, blank = 100 - used.reduce((a, b) => a + b, 0) / 80;
  totals.cuts += cuts; totals.blank += blank; totals.names += seen.parts.filter((p) => p.kind === 'name').length; totals.big += seen.parts.filter((p) => p.kind === 'big').length;
  if (n === 0 && !seen.texts.some((t) => t.y < 1000)) errors.push('1장: 첫 1,000px 안에 글자가 없습니다.');
  console.log(`${where} ${file}: 컷 ${cuts}, 빈 화면 ${blank.toFixed(0)}%`);
  if (shots) await tab.screenshot({ path: path.join(shots, file.replace('.dc.html', '.png')) });
}
await browser.close();

for (const [id, at] of Object.entries(ids)) if (at.length > 1) errors.push(`칸 번호 ${id}가 ${at.length}번 쓰였습니다.`);
const list = path.join(dir, 'Assets.dc.html'); // 요청표가 있으면 칸 번호를 맞춰 본다
if (fs.existsSync(list)) {
  const asked = new Set([...fs.readFileSync(list, 'utf8').matchAll(/<tr><td[^>]*>(S-\d+b?)<\/td>/g)].map((m) => m[1]));
  for (const id of Object.keys(ids)) if (!asked.has(id)) errors.push(`${id}가 에셋 요청표에 없습니다.`);
  for (const id of asked) if (!ids[id]) errors.push(`요청표의 ${id}가 웹툰에 없습니다.`);
}
if (files.length < 2 || files.length > 4) warnings.push(`분량이 ${files.length}장입니다. 기본은 2~4장입니다.`);
if (totals.names > 4) warnings.push(`이름표가 ${totals.names}개입니다. 4개까지가 좋습니다.`);
if (totals.big > 3) warnings.push(`큰 한마디가 ${totals.big}번입니다. 3번까지가 좋습니다.`);
if (fontsMissing) warnings.push('웹 글꼴을 불러오지 못했습니다. 줄 너비가 실제와 다를 수 있습니다.');
if (type) {
  const c = totals.cuts / files.length, b = Math.round(totals.blank / files.length), { cuts, blank } = TYPES[type];
  if (c < cuts[0] || c > cuts[1]) warnings.push(`한 장당 컷이 ${c.toFixed(1)}개입니다. ${type}은 ${cuts.join('~')}개입니다.`);
  if (b < blank[0] || b > blank[1]) warnings.push(`빈 화면이 ${b}%입니다. ${type}은 ${blank.join('~')}%입니다.`);
}
const empty = Object.entries(ids).filter(([, at]) => at.some((a) => a.empty)).map(([id]) => id);
console.log(`칸 ${Object.keys(ids).length}개, 비어 있는 칸 ${empty.length}개${empty.length ? `: ${empty.join(', ')}` : ''}`);
for (const w of warnings) console.log(`경고  ${w}`);
for (const e of errors) console.log(`오류  ${e}`);
console.log(errors.length ? `오류 ${errors.length}개` : '통과');
process.exit(errors.length ? 1 : 0);
