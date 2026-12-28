// 웹툰 부품: 대본의 좌표와 글을 디자인 캔버스 파일(.dc.html)로 바꾼다.
// 모든 부품은 1000×8000 한 장 안의 좌표(px)로 놓는다. 나중에 온 부품이 위에 겹친다.
// 가로 위치: { x } 왼쪽에서, { r } 오른쪽에서, 둘 다 없으면 가운데.
import fs from 'node:fs';
import path from 'node:path';

export const FONTS = {
  link: 'https://fonts.googleapis.com/css2?family=Dokdo&family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;700&display=swap',
  talk: "'IBM Plex Sans KR', sans-serif", // 대사
  tell: "'Gowun Batang', serif", // 나레이션, 한마디, 타이틀
  sfx: "'Dokdo', cursive", // 효과음
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const lines = (s) => esc(s).split('/').map((t) => t.trim()).join('<br>'); // 대본의 줄바꿈 기호 /
const css = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== false)
  .map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}: ${v}`).join('; ');
const across = ({ x, r }) => (x !== undefined ? { left: `${x}px` } : r !== undefined ? { right: `${r}px` } : { left: '0px', right: '0px', marginInline: 'auto' });
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// 칸. 틀(테두리·기울기·겹침)과 그림 자리를 나눠서, 그림이 들어와도 틀이 남는다.
// src: 받은 그림의 주소(없으면 빈칸). at: 칸에 맞춰 자를 때 남길 중심(가로 세로).
// slant: [왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래]를 안쪽으로 깎는 px. fade: 테두리 없이 위아래로 사라짐.
export function panel({ id, y, x = 0, w = 1000, h, note = '', tint = '#c9cfd3', ink = '#2a3036', line = '#111', slant, fade, src, at = '50% 50%' }) {
  const mask = fade && 'linear-gradient(180deg, transparent, #000 18%, #000 82%, transparent)';
  const frame = css({
    position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, boxSizing: 'border-box', overflow: 'hidden',
    ...(slant || fade ? {} : w >= 1000 ? { borderTop: `3px solid ${line}`, borderBottom: `3px solid ${line}` } : { border: `3px solid ${line}` }),
    maskImage: mask, WebkitMaskImage: mask,
  });
  const hole = css({ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
    textAlign: 'center', background: tint, color: ink, fontFamily: FONTS.talk, fontSize: '30px', lineHeight: 1.4 });
  const inside = src
    ? `<img src="${esc(src)}" alt="${esc(note)}" style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: ${at}">`
    : `<div data-picture-slot style="${hole}">${id}${note ? `<br>${esc(note)}` : ''}</div>`;
  if (!slant) return `<div data-kind="panel" data-id="${id}" style="${frame}">${inside}</div>`;
  const [a, b, c, d] = slant; // 틀은 자르고, 테두리 선은 그 위에 따로 긋는다
  const cut = css({ position: 'absolute', inset: 0, overflow: 'hidden', clipPath: `polygon(0 ${a}px, 100% ${b}px, 100% calc(100% - ${c}px), 0 calc(100% - ${d}px))` });
  const rule = `<svg aria-hidden="true" viewBox="0 0 ${w} ${h}" style="position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none"><path d="M0 ${a} L${w} ${b} M0 ${h - d} L${w} ${h - c}" stroke="${line}" stroke-width="3" fill="none"/></svg>`;
  return `<div data-kind="panel" data-id="${id}" style="${frame}"><div style="${cut}">${inside}</div>${rule}</div>`;
}

function burst(seed = 7, n = 22, deep = 0.2) { // 가시 풍선 외곽선
  const next = rand(seed), pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? 1 - deep - next() * 0.05 : 0.9 + next() * 0.1;
    pts.push(`${(50 + 49 * k * Math.cos(a)).toFixed(1)},${(50 + 49 * k * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}"`;
}
function cloud(n = 11) { // 속마음 풍선 외곽선
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, X = (50 + 42 * Math.cos(a)).toFixed(1), Y = (50 + 40 * Math.sin(a)).toFixed(1);
    d += i ? ` A 13 13 0 0 1 ${X} ${Y}` : `M ${X} ${Y}`;
  }
  return `<path d="${d} Z"`;
}

// 말풍선. shape: round 보통 / burst 외침 / dark 위압 / faint 흘려듣는 말 / whisper 속삭임 / cloud 속마음 / plate 격식 있는 말(장식 상자)
// tail: 'bl' 'br' 'tl' 'tr' (말하는 사람 쪽 모서리). 없으면 떠 있는 풍선.
export function talk({ text, y, x, r, shape = 'round', tail, size = 38, weight = 500, seed }) {
  const dark = shape === 'dark', fill = dark ? '#0c0e11' : '#fff', ink = dark ? '#fff' : '#111', edge = dark ? '#fff' : '#111';
  const drawn = shape === 'burst' || shape === 'cloud';
  const pad = shape === 'burst' ? [1.9, 2.6] : shape === 'cloud' ? [1.7, 2.2] : [1.15, 1.7];
  const box = css({
    position: 'absolute', ...across({ x, r }), top: `${y}px`, width: 'max-content', boxSizing: 'border-box',
    padding: `${Math.round(size * pad[0])}px ${Math.round(size * pad[1])}px`, textAlign: 'center', whiteSpace: 'nowrap',
    fontFamily: FONTS.talk, fontSize: `${size}px`, fontWeight: weight, lineHeight: 1.4, color: ink,
    ...(drawn ? {} : { background: fill, border: `${shape === 'whisper' ? '3px dashed' : '3px solid'} ${edge}`, borderRadius: shape === 'plate' ? '0' : '50%' }),
    ...(shape === 'plate' ? { outline: `2px solid ${edge}`, outlineOffset: '-14px' } : {}),
    ...(shape === 'faint' ? { filter: 'blur(1.6px)', opacity: 0.8 } : {}),
  });
  const back = drawn ? `<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style="position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible">${shape === 'burst' ? burst(seed) : cloud()} fill="${fill}" stroke="${edge}" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>` : '';
  const flip = `${tail?.[1] === 'r' ? 'scaleX(-1) ' : ''}${tail?.[0] === 't' ? 'scaleY(-1)' : ''}`.trim();
  const tip = tail ? `<svg aria-hidden="true" viewBox="0 0 60 60" style="${css({ position: 'absolute', width: '60px', height: '60px', overflow: 'visible',
    [tail[1] === 'l' ? 'left' : 'right']: '24%', [tail[0] === 'b' ? 'bottom' : 'top']: drawn ? '-16px' : '-42px', transform: flip || undefined })}"><path d="M14 8 C 14 28, 8 42, 0 54 C 20 46, 36 30, 44 12" fill="${fill}" stroke="${edge}" stroke-width="3" stroke-linejoin="round"/></svg>` : '';
  return `<div data-kind="talk" data-shape="${shape}" style="${box}">${back}${tip}<div data-text style="position: relative">${lines(text)}</div></div>`;
}

// 나레이션 상자
export const tell = ({ text, y, x, r, dark, size = 38 }) => `<div data-kind="tell" style="${css({
  position: 'absolute', ...across({ x, r }), top: `${y}px`, width: 'max-content', boxSizing: 'border-box', padding: '34px 44px', textAlign: 'center', whiteSpace: 'nowrap',
  background: dark ? '#0c0e11' : '#fff', color: dark ? '#fff' : '#111', border: `2px solid ${dark ? '#fff' : '#111'}`,
  fontFamily: FONTS.tell, fontWeight: 700, fontSize: `${size}px`, lineHeight: 1.5 })}"><div data-text>${lines(text)}</div></div>`;

// 이름표
export const name = ({ of, who, y, x, r }) => `<div data-kind="name" style="${css({
  position: 'absolute', ...across({ x, r }), top: `${y}px`, width: 'max-content', boxSizing: 'border-box', padding: '22px 36px', background: '#fff', color: '#111',
  border: '2px solid #111', fontFamily: FONTS.tell, textAlign: 'center', whiteSpace: 'nowrap' })}"><div data-text style="font-size: 30px; line-height: 1.4">${esc(of)}</div><div data-text style="font-size: 44px; font-weight: 700; line-height: 1.35">${esc(who)}</div></div>`;

// 큰 한마디 (작품 전체 3번까지)
export const big = ({ text, y, x, r, size = 76, color = '#111' }) => `<div data-kind="big" style="${css({
  position: 'absolute', ...across({ x, r }), top: `${y}px`, width: 'max-content', textAlign: 'center', whiteSpace: 'nowrap', color,
  fontFamily: FONTS.tell, fontWeight: 700, fontSize: `${size}px`, lineHeight: 1.45 })}"><div data-text>${lines(text)}</div></div>`;

// 효과음. turn: 소리가 나아가는 방향으로 기울이는 각도
export const sfx = ({ text, y, x, r, size = 130, turn = -8, color = '#111', rim = '#fff' }) => `<div data-kind="sfx" style="${css({
  position: 'absolute', ...across({ x, r }), top: `${y}px`, width: 'max-content', whiteSpace: 'nowrap', color, fontFamily: FONTS.sfx, fontSize: `${size}px`, lineHeight: 1,
  transform: `rotate(${turn}deg)`, WebkitTextStroke: rim ? `10px ${rim}` : undefined, paintOrder: 'stroke fill' })}"><div data-text>${lines(text)}</div></div>`;

// 글자가 중심인 소품(이름표, 표지판, 서류). html에는 글자와 도형만 쓴다. 인물·풍경은 그리지 않는다.
export const prop = ({ html, y, x, r, w, h, turn = 0 }) => `<div data-kind="prop" style="${css({
  position: 'absolute', ...across({ x, r }), top: `${y}px`, width: `${w}px`, height: `${h}px`, transform: turn ? `rotate(${turn}deg)` : undefined })}">${html}</div>`;

// 타이틀. logo: 로고 그림을 받을 칸의 높이(px). 주면 글자 제목 대신 빈칸이 생긴다.
export const title = ({ text, sub, y, logo, color = '#111', size = 104 }) => `<div data-kind="title" style="${css({
  position: 'absolute', left: '0px', width: '1000px', top: `${y}px`, textAlign: 'center', color, fontFamily: FONTS.tell })}">${logo ? `<div data-picture-slot="contain" style="width: 800px; height: ${logo}px; margin: 0 auto; border: 2px dashed ${color}; box-sizing: border-box; font-size: 30px">로고</div>` : `<h1 data-text style="margin: 0; font-size: ${size}px; font-weight: 700; line-height: 1.3">${lines(text)}</h1>`}${sub ? `<div data-text style="margin-top: 28px; font-size: 34px; line-height: 1.5">${lines(sub)}</div>` : ''}</div>`;

// 한 장. sky: [[y, 색], ...] 배경색이 바뀌는 지점
export function page({ name: label, sky, parts, w = 1000, h = 8000 }) {
  const bg = sky.length > 1 ? `linear-gradient(180deg, ${sky.map(([at, c]) => `${c} ${at}px`).join(', ')})` : sky[0][1];
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>${esc(label)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="${esc(FONTS.link)}" rel="stylesheet">
<style>
body{margin:0}
</style>
</helmet>
<div data-page style="position: relative; width: ${w}px; height: ${h}px; overflow: hidden; background: ${bg}">
${parts.join('\n')}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
renderVals() { return {}; }
}
</script>
</body>
</html>
`;
}

// 웹툰 장들을 저장한다. 첫 장은 Main, 다음은 P2, P3...  장끼리는 좌우로 80px 띄운다.
export function save(dir, workTitle, pages, tabs = [{ id: 'toon', name: '웹툰' }, { id: 'script', name: '대본' }, { id: 'assets', name: '에셋 요청표' }]) {
  const root = path.join(dir, 'project');
  fs.mkdirSync(root, { recursive: true });
  const index = { v: 3, createdOnFiles: { v: 1, at: new Date().toISOString().slice(0, 19) + 'Z' }, title: workTitle, launch: { view: 'canvas', page: 'toon' },
    pages: tabs, boards: {}, order: [], notes: {}, designSystems: [] };
  const at = {};
  pages.forEach((p, i) => {
    const file = p.file ?? (i ? `P${i + 1}.dc.html` : 'Main.dc.html'), on = p.on ?? 'toon', w = p.w ?? 1000, h = p.h ?? 8000;
    fs.writeFileSync(path.join(root, file), p.html ?? page(p));
    index.boards[file] = { x: at[on] ?? 0, y: 0, w, h, title: p.name, page: on };
    at[on] = (at[on] ?? 0) + w + 80;
    index.order.push(file);
  });
  fs.writeFileSync(path.join(root, 'canvas.json'), JSON.stringify(index, null, 1));
}

// 대본·요청표 장: 제목, 문단, 표
export function sheet({ name: label, file, on, w = 1600, h, title: head, blocks }) {
  const cell = 'padding: 14px 16px; border: 1px solid #b9bfc4; text-align: left; vertical-align: top';
  const body = blocks.map((b) => typeof b === 'string'
    ? (b.startsWith('## ') ? `<h2 style="margin: 28px 0 0; font-size: 32px; line-height: 1.4">${esc(b.slice(3))}</h2>` : `<p style="margin: 0; font-size: 24px; line-height: 1.6">${esc(b)}</p>`)
    : `<table style="width: 100%; border-collapse: collapse; font-size: 22px; line-height: 1.5; word-break: keep-all"><thead><tr>${b[0].map((c) => `<th style="${cell}; background: #e8ecee">${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.slice(1).map((row) => `<tr>${row.map((c, i) => `<td style="${cell}${i ? '' : '; white-space: nowrap'}">${i ? esc(c).replace(/S-\d+\w?/g, '<span style="white-space: nowrap">$&</span>') : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('\n');
  const html = page({ name: label, sky: [[0, '#fff']], w, h, parts: [`<div style="padding: 64px; display: flex; flex-direction: column; gap: 20px; font-family: ${FONTS.talk}; color: #15191c"><h1 style="margin: 0; font-size: 48px; line-height: 1.3">${esc(head)}</h1>`, body, '</div>'] });
  return { name: label, file, on, w, h, html };
}
