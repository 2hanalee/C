#!/usr/bin/env node
// 웹툰 장 검사.  node check.mjs <project 폴더> [--type 독백형|대화형|장면형|안내형|펼침형, 장마다 다르면 쉼표로] [--shots <폴더>]
// 오류가 있으면 종료 코드 1. 경고는 알려주기만 한다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [dir, ...rest] = process.argv.slice(2);
const opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined);
if (!dir) { console.error('project 폴더를 지정하세요.'); process.exit(2); }
const TYPES = { 독백형: { cuts: [3, 5], blank: [45, 55] }, 대화형: { cuts: [5, 7], blank: [35, 40] }, 장면형: { cuts: [7, 9], blank: [12, 25] }, 안내형: { cuts: [5, 7], blank: [20, 35] }, 펼침형: { cuts: [3, 5], blank: [35, 55] } };
const type = opt('--type'), shots = opt('--shots');
const types = type?.split(',') ?? [];
if (types.some((t) => !TYPES[t])) { console.error(`유형은 ${Object.keys(TYPES).join(', ')} 중 하나입니다.`); process.exit(2); }

const index = JSON.parse(fs.readFileSync(path.join(dir, 'canvas.json'), 'utf8'));
const files = index.order.filter((f) => (index.boards[f].page ?? 'toon') === 'toon');
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1000, height: 8000 } });
const errors = [], warnings = [], ids = {}, totals = { big: 0, tallest: 0 }, pictures = [];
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
    if (t.kind === 'talk' && t.rows.some((s) => [...s.replace(/[“”]/g, '')].length > 14)) errors.push(`${where}: 한 줄이 14자를 넘습니다. ${say(t)}`);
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
  totals.big += seen.parts.filter((p) => p.kind === 'big').length;
  totals.tallest = Math.max(totals.tallest, ...seen.parts.filter((p) => p.kind === 'panel').map((p) => p.b - p.y));
  const kind = types.length > 1 ? types[n] : types[0];
  if (kind) {
    const b = Math.round(blank), range = TYPES[kind];
    if (cuts < range.cuts[0] || cuts > range.cuts[1]) warnings.push(`${where}: 컷이 ${cuts}개입니다. ${kind}은 ${range.cuts.join('~')}개입니다.`);
    if (b < range.blank[0] || b > range.blank[1]) warnings.push(`${where}: 빈 화면이 ${b}%입니다. ${kind}은 ${range.blank.join('~')}%입니다.`);
  }
  // 연출 경고 (guide/directing.md)
  const say2 = seen.texts.filter((t) => t.kind === 'talk' || t.kind === 'tell' || t.kind === 'voice').sort((a, b) => a.y - b.y);
  if (say2.length < 6) warnings.push(`${where}: 대사와 나레이션이 ${say2.length}개입니다. 펼친 장도 6개쯤은 됩니다. 말하지 않고 넘어간 정보가 없는지 봅니다.`);
  for (let i = 0; i + 3 < say2.length; i++) if (say2[i + 3].b - say2[i].y < 2000) { warnings.push(`${where}: 폰 한 화면에 말이 4개 이상 몰렸습니다. 간격을 벌리거나 장을 늘립니다. ${say(say2[i])}부터`); break; }
  const side = (t) => { const c = (t.x + t.r) / 2; return c < 440 ? '왼쪽' : c > 560 ? '오른쪽' : ''; };
  for (let i = 0; i + 2 < say2.length; i++) if (side(say2[i]) && side(say2[i]) === side(say2[i + 1]) && side(say2[i]) === side(say2[i + 2])) { warnings.push(`${where}: 글이 ${side(say2[i])}에 세 번 이어집니다. ${say(say2[i])}부터`); break; }
  const gaps = []; let from = -1;
  for (let y = 0; y <= 8000; y++) { if (y < 8000 && !used[y]) { if (from < 0) from = y; } else if (from >= 0) { if (y - from >= 80) gaps.push(y - from); from = -1; } }
  for (let i = 0; i + 3 < gaps.length; i++) { const g = gaps.slice(i, i + 4); if (Math.max(...g) - Math.min(...g) < 60) { warnings.push(`${where}: 비슷한 간격(${g.join(', ')}px)이 네 번 이어집니다. 일부러 맞춘 게 아니면 바꿉니다.`); break; } }
  if (n === 0 && !seen.texts.some((t) => t.y < 1000)) errors.push('1장: 첫 1,000px 안에 글자가 없습니다.');
  console.log(`${where} ${file}: 컷 ${cuts}, 빈 화면 ${blank.toFixed(0)}%`);
  if (shots) pictures.push(await tab.screenshot({ path: path.join(shots, file.replace('.dc.html', '.png')) }));
}
if (shots) { // 폰 화면(390×844) 단위로 자른 모음. 왼쪽 위부터 읽는다.
  const total = files.length * 8000 * 0.39, frames = Math.ceil(total / 844);
  const urls = pictures.map((b) => `data:image/png;base64,${b.toString('base64')}`);
  const near = (i) => urls.map((u, k) => ({ u, top: k * 3120 - i * 844 })).filter(({ top }) => top < 844 && top + 3120 > 0) // 그 화면에 걸친 장만 넣는다
    .map(({ u, top }) => `<img src="${u}" style="position:absolute;left:0;top:${top}px;width:390px">`).join('');
  await tab.setViewportSize({ width: 6 * 410, height: Math.ceil(frames / 6) * 864 });
  await tab.setContent(`<body style="margin:0;background:#c33;display:grid;grid-template-columns:repeat(6,390px);gap:20px">${Array.from({ length: frames }, (_, i) => `<div style="position:relative;width:390px;height:844px;overflow:hidden">${near(i)}</div>`).join('')}</body>`);
  await tab.screenshot({ path: path.join(shots, 'phone.png') });
}
await browser.close();

for (const [id, at] of Object.entries(ids)) if (at.length > 1) errors.push(`칸 번호 ${id}가 ${at.length}번 쓰였습니다.`);
const list = path.join(dir, 'Assets.dc.html'); // 요청표가 있으면 칸 번호를 맞춰 본다
if (fs.existsSync(list)) {
  const asked = new Set([...fs.readFileSync(list, 'utf8').matchAll(/<tr><td[^>]*>(S-\d+b?)<\/td>/g)].map((m) => m[1]));
  for (const id of Object.keys(ids)) if (!asked.has(id)) errors.push(`${id}가 에셋 요청표에 없습니다.`);
  for (const id of asked) if (!ids[id]) errors.push(`요청표의 ${id}가 웹툰에 없습니다.`);
}
if (files.length < 2) warnings.push(`분량이 ${files.length}장입니다. 2장부터입니다.`);
if (totals.big > 3) warnings.push(`큰 한마디가 ${totals.big}번입니다. 3번까지가 좋습니다.`);
if (fontsMissing) warnings.push('웹 글꼴을 불러오지 못했습니다. 줄 너비가 실제와 다를 수 있습니다.');
if (totals.tallest < 1400) warnings.push(`가장 큰 컷이 ${Math.round(totals.tallest)}px입니다. 1,400px 넘는 보여주기 컷을 한 번은 둡니다.`);
const empty = Object.entries(ids).filter(([, at]) => at.some((a) => a.empty)).map(([id]) => id);
console.log(`칸 ${Object.keys(ids).length}개, 비어 있는 칸 ${empty.length}개${empty.length ? `: ${empty.join(', ')}` : ''}`);
for (const w of warnings) console.log(`경고  ${w}`);
for (const e of errors) console.log(`오류  ${e}`);
console.log(errors.length ? `오류 ${errors.length}개` : '통과');
process.exit(errors.length ? 1 : 0);
