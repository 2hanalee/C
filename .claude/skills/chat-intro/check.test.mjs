// 검사기 시험: 일부러 망가뜨린 웹툰에서 오류를 모두 잡고, 멀쩡한 웹툰은 통과시키는지 본다.
// node .claude/skills/chat-intro/check.test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { panel, talk, tell, name, big, sfx, prop, title, sheet, save } from './parts.mjs';

const run = (pages) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-intro-'));
  save(dir, '시험', pages);
  const r = spawnSync('node', [new URL('./check.mjs', import.meta.url).pathname, path.join(dir, 'project'), '--type', '대화형', '--shots', path.join(dir, 'shots')], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr, dir };
};
const sky = [[0, '#fff']];
const list = (...ids) => sheet({ name: '요청표', file: 'Assets.dc.html', on: 'assets', h: 900, title: '요청표', blocks: [[['칸'], ...ids.map((i) => [i])]] });

const good = run([
  { name: '1장', sky, parts: [talk({ text: '첫마디', y: 300 }), panel({ id: 'S-01', y: 1000, h: 800, slant: [60, 0, 60, 0] }), panel({ id: 'S-02', y: 2000, h: 700, fade: true }),
    ...['round', 'burst', 'dark', 'faint', 'whisper', 'plate'].map((shape, i) => talk({ text: '세 줄까지 / 담기는 / 풍선', y: 3000 + i * 420, x: i % 2 ? 560 : 120, shape, tail: i % 2 ? 'bl' : 'br' }))] },
  { name: '2장', sky, parts: [name({ of: '소속', who: '이름', y: 200 }), sfx({ text: '쾅', y: 700 }), big({ text: '한마디', y: 1200 }), tell({ text: '상자', y: 1700 }), prop({ html: '<div style="font-size: 32px">표지</div>', y: 2200, w: 300, h: 100 }), title({ text: '제목', sub: '부제', y: 6500 }), title({ logo: 300, sub: '부제', y: 7300 })] },
  list('S-01', 'S-02')]);

const bad = run([
  { name: '1장', sky, h: 7900, parts: [panel({ id: 'S-01', y: 1500, h: 500 }), tell({ text: '첫 글이 늦다', y: 1600 }), talk({ text: '작은 글', y: 2300, size: 24 }), talk({ text: '한 / 두 / 세 / 네', y: 2700 }),
    talk({ text: '한 줄에 열네 글자를 넘기면 안 된다', y: 3300 }), tell({ text: '가려질 글', y: 3800 }), panel({ id: 'S-02', y: 3780, h: 300 }), big({ text: '밖으로 나가는 글', y: 4600, x: 700 }), prop({ html: '<div style="font-size: 20px">잔글씨</div>', y: 5200, w: 200, h: 60 })] },
  { name: '2장', sky, parts: [panel({ id: 'S-02', y: 100, h: 300 }), panel({ id: 'S-03', y: 7800, h: 400 }), ...[0, 1, 2, 3, 4].map((i) => talk({ text: '왼쪽', y: 1000 + i * 300, x: 60 }))] },
  list('S-01', 'S-02', 'S-09')]);

const want = ['크기가 1000×7900', '첫 1,000px', '24px', '4줄', '14자', '가려질 글" 위에 S-02', '장 밖으로', '소품 글자가 20px', 'S-02가 2번', 'S-03 부품이 장 경계', 'S-03가 에셋 요청표에 없', '요청표의 S-09', '글이 5개 이상', '왼쪽에 세 번', '네 번 이어집니다', '보여주기 컷', '말하지 않고 넘어간'];
const missed = want.filter((w) => !bad.out.includes(w));
const ok = good.code === 0 && bad.code === 1 && !missed.length;
if (!ok) console.log(good.out, bad.out, '놓친 것:', missed);
console.log(ok ? `통과: 정상 견본 통과, 망가진 견본에서 ${want.length}가지 모두 검출` : '실패', good.dir);
process.exit(ok ? 0 : 1);
