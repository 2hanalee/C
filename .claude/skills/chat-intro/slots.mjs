#!/usr/bin/env node
// 칸마다 실제 크기와 "비워 둘 곳"(풍선·상자·이름표가 덮는 자리)을 잰다. 에셋 요청표에 그대로 옮긴다.
// node slots.mjs <project 폴더>        간격을 고칠 때마다 다시 돌린다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const dir = process.argv[2];
if (!dir) { console.error('project 폴더를 지정하세요.'); process.exit(2); }
const index = JSON.parse(fs.readFileSync(path.join(dir, 'canvas.json'), 'utf8'));
const files = index.order.filter((f) => (index.boards[f].page ?? 'toon') === 'toon');
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1000, height: 8000 } });
const up = (v) => Math.ceil((v + 20) / 10) * 10; // 여유 20px을 더해 10px 단위로 올린다
console.log('| 칸 | 크기 | 비워 둘 곳 |\n|---|---|---|');
for (const file of files) {
  const html = fs.readFileSync(path.join(dir, file), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<\/?(x-dc|helmet)>/g, '');
  await tab.setContent(html, { waitUntil: 'networkidle' }).catch(() => {});
  const parts = await tab.evaluate(async () => {
    await document.fonts.ready;
    return [...document.querySelectorAll('[data-kind]')].map((el) => { const b = el.getBoundingClientRect(); return { kind: el.dataset.kind, id: el.dataset.id, x: b.left, y: b.top, r: b.right, b: b.bottom }; });
  });
  for (const p of parts.filter((q) => q.kind === 'panel')) {
    const w = p.r - p.x, h = p.b - p.y, taken = [];
    for (const q of parts.filter((o) => o.kind !== 'panel')) {
      const x = Math.max(p.x, q.x), r = Math.min(p.r, q.r), y = Math.max(p.y, q.y), b = Math.min(p.b, q.b);
      if (r - x < 15 || b - y < 15) continue;
      const cx = ((x + r) / 2 - p.x) / w, cy = ((y + b) / 2 - p.y) / h;
      const side = cx < 0.42 ? '왼쪽' : cx > 0.58 ? '오른쪽' : '가운데', level = cy < 0.36 ? '위' : cy > 0.64 ? '아래' : '중간';
      taken.push([cy, `${side} ${level} ${up(r - x)}×${up(b - y)}${q.kind === 'sfx' ? '(효과음)' : ''}`]);
    }
    console.log(`| ${p.id} | ${w}×${h} | ${taken.sort((m, n) => m[0] - n[0]).map((t) => t[1]).join(', ') || '없음'} |`);
  }
}
await browser.close();
