// 컴퓨터 속 컴퓨터를 모니터 캔버스에 그린다.
import { FAULTS, Nest, VIEW } from './nest.js';

const FONT = 'Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const { w: W, h: H } = VIEW;
const BLUE = '#1f5fe0';
// 대수마다 바탕색이 바뀌어서 얼마나 들어왔는지 테두리로 보인다
const GROUNDS = ['#4f6d86', '#3f7f6a', '#b5523b', '#6b4f8f', '#c08a2c', '#2f6f8f', '#8f3f5f', '#56703a'];
const ground = (depth) => GROUNDS[(depth - 1) % GROUNDS.length];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 여러 겹이어도 가장 안쪽 화면은 글자를 읽을 수 있는 크기로 남긴다 */
const scaleAt = (i) => 0.7 + 0.3 * 0.62 ** i;
const SHOWN = 6;

let buffer, small;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function text(g, str, x, y, size, color, align = 'left', weight = 600) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(str, x, y);
}
function box(g, r, radius, fill) {
  g.beginPath();
  g.roundRect(r.x, r.y, r.w, r.h, radius);
  g.fillStyle = fill;
  g.fill();
}
function button(g, r, label, pressed, fill = '#fff', ink = '#14181d', size = 28) {
  box(g, { ...r, y: r.y + 5 }, 10, 'rgba(0,0,0,.35)');
  const at = { ...r, y: r.y + (pressed ? 4 : 0) };
  box(g, at, 10, fill);
  text(g, label, r.x + r.w / 2, at.y + r.h / 2 + 1, size, ink, 'center');
}
/** 아주 작은 컴퓨터 그림: 버튼과 바탕화면 아이콘에 쓴다 */
export function tinyComputer(g, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  box(g, { x: 0, y: 0, w: 60, h: 40 }, 4, '#14181d');
  box(g, { x: 4, y: 4, w: 52, h: 32 }, 2, color);
  box(g, { x: 17, y: 11, w: 26, h: 18 }, 2, '#14181d');
  box(g, { x: 20, y: 14, w: 20, h: 12 }, 1, '#fff');
  box(g, { x: 25, y: 40, w: 10, h: 6 }, 0, '#14181d');
  box(g, { x: 14, y: 45, w: 32, h: 5 }, 2, '#14181d');
  g.restore();
}
function pointer(g, { x, y }) {
  g.beginPath();
  for (const [a, b] of [[0, 0], [0, 40], [10, 31], [17, 47], [25, 43], [18, 28], [31, 27]]) g.lineTo(x + a, y + b);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = '#101418';
  g.stroke();
  g.fillStyle = '#fff';
  g.fill();
}

/** 지금 조작하는 컴퓨터의 화면 */
function drawDesktop(g, nest, now) {
  const { depth } = nest;
  g.fillStyle = ground(depth);
  g.fillRect(0, 0, W, H);
  // 바탕 무늬: 안으로 들어가는 네모들
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(255,255,255,.14)';
  for (let k = 1; k < 7; k++) g.strokeRect((W * (1 - 0.72 ** k)) / 2, (H * (1 - 0.72 ** k)) / 2, W * 0.72 ** k, H * 0.72 ** k);

  if (nest.phase === 'boot') {
    g.fillStyle = '#0b0d10';
    g.fillRect(0, 0, W, H);
    text(g, `${depth}대째 컴퓨터를 켜는 중`, W / 2, 230, 48, '#fff', 'center');
    g.fillStyle = '#343a42';
    g.fillRect(262, 300, 500, 14);
    g.fillStyle = '#fff';
    g.fillRect(262, 300, 500 * Math.min(1, nest.time / 1.2), 14);
    if (nest.faults.length) text(g, `고장: ${nest.faults.map((f) => FAULTS[f]).join(', ')}`, W / 2, 370, nest.faults.length > 2 ? 24 : 32, '#ffd45e', 'center');
    return;
  }
  if (nest.blue === 'on') return drawBlue(g, nest);

  // 온도 막대
  g.fillStyle = '#12161b';
  g.fillRect(0, 0, W, 50);
  const hot = nest.heat;
  text(g, hot > 0.75 ? '너무 뜨거워요!' : '온도', 20, 26, 28, '#fff');
  g.fillStyle = '#3b424b';
  g.fillRect(230, 16, 560, 18);
  g.fillStyle = hot > 0.75 ? '#ff4b33' : hot > 0.45 ? '#ffb02e' : '#59d5ff';
  g.fillRect(230, 16, 560 * hot, 18);
  text(g, `${depth}대째`, W - 20, 26, 28, '#fff', 'right');

  const n = nest.next;
  const pressed = nest.press?.id;
  box(g, { ...n, y: n.y + 6 }, 14, 'rgba(0,0,0,.35)');
  const top = pressed === 'next' ? 5 : 0;
  box(g, { ...n, y: n.y + top }, 14, '#fff');
  tinyComputer(g, n.x + 93, n.y + 14 + top, 1.4, ground(depth + 1));
  const tired = nest.faults.includes('flee') && !nest.flees;
  text(g, nest.has('glitch') ? '컴퓨붥 켜긿' : tired ? '헉헉… 켜기' : '컴퓨터 켜기', n.x + n.w / 2, n.y + 118 + top, 36, '#14181d', 'center', 600);
  button(g, nest.offButton, '끄기', pressed === 'off', '#2a3038', '#fff', 32);

  for (const p of nest.popups) {
    box(g, { ...p, x: p.x + 6, y: p.y + 8 }, 8, 'rgba(0,0,0,.4)');
    box(g, p, 8, '#f1f2f3');
    box(g, { ...p, h: 40 }, 8, '#b3261e');
    text(g, '알림', p.x + 16, p.y + 21, 26, '#fff');
    text(g, p.text, p.x + 20, p.y + 80, 25, '#14181d');
    button(g, Nest.popupButton(p), '확인', pressed === `popup-${p.text}`, BLUE, '#fff', 28);
  }
}

function drawBlue(g, nest) {
  g.fillStyle = '#1747b8';
  g.fillRect(0, 0, W, H);
  text(g, '컴퓨터가 삐졌습니다', 70, 130, 64, '#fff');
  text(g, `너무 깊이 들어와서 ${nest.depth}대째 컴퓨터가 멈췄어요.`, 70, 220, 32, '#fff');
  text(g, `달래려면 키보드에서 ${nest.blueKeyName} 키를 누르세요.`, 70, 310, 40, '#fff');
  text(g, nest.wrongKeys ? `그 키 말고요. (${nest.wrongKeys}번 틀림)` : '오류 코드: COMPUTER_IN_COMPUTER', 70, 400, 30, '#cfe0ff');
}

function drawResult(g, nest) {
  g.fillStyle = '#0d1014';
  g.fillRect(0, 0, W, H);
  text(g, '전부 꺼졌어요', W / 2, 100, 40, '#fff', 'center');
  text(g, `${nest.reached}대째`, W / 2, 200, 110, '#fff', 'center');
  text(g, nest.newRecord ? '새 기록이에요!' : `최고 기록은 ${nest.best}대째`, W / 2, 300, 36, nest.newRecord ? '#ffd45e' : '#b9c0c8', 'center');
  const [again, close] = nest.resultButtons;
  button(g, again, '다시 들어가기', nest.press?.id === 'again', BLUE, '#fff', 34);
  button(g, close, '그만하기', nest.press?.id === 'close', '#fff', '#14181d', 34);
  pointer(g, nest.cursor);
}

/** 화면을 다시 그려야 하는지 알려 주는 값. 움직임이 있을 때만 자주 바뀐다. */
export function nestStamp(nest, now) {
  if (nest.phase === 'boot' || nest.phase === 'crash') return `n${nest.version}|${Math.floor(now / 33)}`;
  return `n${nest.version}|${Math.floor(now / 250)}`;
}

export function drawNest(g, nest, now) {
  if (nest.phase === 'result') return drawResult(g, nest);
  buffer ??= canvas(W, H);
  small ??= canvas(W / 10, H / 10);
  const b = buffer.getContext('2d');
  b.setTransform(1, 0, 0, 1, 0, 0);
  drawDesktop(b, nest, now);
  if (nest.has('dark') && nest.blue !== 'on') {
    const { x, y } = nest.cursor;
    const light = b.createRadialGradient(x, y, 60, x, y, 190);
    light.addColorStop(0, 'rgba(4,5,8,0)');
    light.addColorStop(1, 'rgba(4,5,8,.97)');
    b.fillStyle = light;
    b.fillRect(0, 50, W, H - 50);
  }
  if (nest.phase === 'play' && nest.blue !== 'on') pointer(b, nest.cursor);

  // 바깥 컴퓨터부터 한 겹씩
  const layers = Math.min(nest.depth, SHOWN + 1);
  const grow = nest.phase === 'boot' && !still ? 1 - (1 - Math.min(1, nest.time / 0.45)) ** 3 : 1;
  for (let i = 0; i < layers; i++) {
    const s = scaleAt(i) * (i === layers - 1 ? 0.25 + 0.75 * grow : 1);
    const r = { w: W * s, h: H * s };
    r.x = (W - r.w) / 2;
    r.y = (H - r.h) * 0.4;
    if (i) {
      const stand = { x: W / 2 - 60, y: r.y + r.h, w: 120, h: 40 };
      box(g, stand, 4, '#0c0e11');
      box(g, { x: r.x - 9, y: r.y - 9, w: r.w + 18, h: r.h + 20 }, 9, '#0c0e11');
    }
    if (i < layers - 1) {
      g.fillStyle = ground(nest.depth - layers + 1 + i);
      g.fillRect(r.x, r.y, r.w, r.h);
    } else paint(g, nest, r, now);
  }
}

function paint(g, nest, r, now) {
  g.save();
  g.beginPath();
  g.rect(r.x, r.y, r.w, r.h);
  g.clip();
  if (nest.phase === 'crash') {
    const off = nest.depth < nest.reached;
    g.fillStyle = off ? '#0b0d10' : '#1747b8';
    g.fillRect(r.x, r.y, r.w, r.h);
    text(g, off ? '픽' : '과열!', W / 2, r.y + r.h / 2, 90, '#fff', 'center');
    g.restore();
    return;
  }
  g.translate(r.x, r.y);
  g.scale(r.w / W, r.h / H);
  if (nest.has('flip')) { g.translate(W, H); g.rotate(Math.PI); }
  if (nest.has('pixel') && nest.blue !== 'on') {
    const s = small.getContext('2d');
    s.drawImage(buffer, 0, 0, small.width, small.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(small, 0, 0, W, H);
    g.imageSmoothingEnabled = true;
  } else g.drawImage(buffer, 0, 0);
  if (nest.has('glitch') && nest.blue !== 'on') glitch(g, nest, now);
  g.restore();
}

/** 깨진 그래픽. 번쩍이지 않게 1초에 두 번보다 느리게 바뀐다. */
function glitch(g, nest, now) {
  let seed = nest.depth * 97 + (still ? 0 : Math.floor(now / 750)) * 31 + 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  rnd();
  for (let i = 0; i < 11; i++) {
    const y = 50 + rnd() * (H - 90);
    const h = 8 + rnd() * 34;
    g.drawImage(buffer, 0, y, W, h, (rnd() - 0.5) * 150, y, W, h);
  }
  const colors = ['#ff2fa0', '#23e05a', '#25d6ff', '#101418', '#ffe04a'];
  for (let i = 0; i < 16; i++) {
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    g.fillRect(Math.floor(rnd() * 32) * 32, 50 + Math.floor(rnd() * 32) * 16, 32 * Math.ceil(rnd() * 3), 16);
  }
  pointer(g, nest.cursor);
}
