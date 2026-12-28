// 모델 모니터에 보이는 화면을 캔버스에 그린다.
import { drawNest, tinyComputer } from './nestScreen.js';
import { SCREEN, TITLE_H, inside } from './sim.js';

const FONT = 'Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const BLUE = '#2f6fed';

function rounded(g, r, radius, fill) {
  g.beginPath();
  g.roundRect(r.x, r.y, r.w, r.h, radius);
  g.fillStyle = fill;
  g.fill();
}

/** 배경은 한 번만 그려 두고 재사용한다: 먹빛 산등성이와 달 */
let wallpaper;
function drawWallpaper() {
  wallpaper = Object.assign(document.createElement('canvas'), { width: SCREEN.w * 2, height: SCREEN.h * 2 });
  const g = wallpaper.getContext('2d');
  g.scale(2, 2);
  const { w, h } = SCREEN;
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#28415f');
  sky.addColorStop(0.55, '#7f9bb0');
  sky.addColorStop(1, '#d9d6c8');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(770, 150, 20, 770, 150, 230);
  glow.addColorStop(0, 'rgba(255,248,226,.85)');
  glow.addColorStop(0.18, 'rgba(255,244,216,.35)');
  glow.addColorStop(1, 'rgba(255,244,216,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  const layers = [['#8fa6b5', 330, 46, 0.006, 1], ['#66839a', 372, 52, 0.0085, 2.4], ['#43607a', 424, 44, 0.011, 4.1], ['#263f57', 474, 38, 0.014, 0.6], ['#14273a', 520, 26, 0.02, 3]];
  for (const [color, base, amp, freq, phase] of layers) {
    const grad = g.createLinearGradient(0, base - amp * 2, 0, base + 130);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#b9c4c6');
    g.fillStyle = color === '#14273a' ? color : grad;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 3) {
      const y = base - amp * (Math.sin(x * freq + phase) + 0.5 * Math.sin(x * freq * 2.3 + phase * 3) + 0.22 * Math.sin(x * freq * 5.7 + phase) + 0.07 * Math.sin(x * freq * 17));
      g.lineTo(x, y);
    }
    g.lineTo(w, h);
    g.fill();
  }
}

export function drawScreen(g, sim, caretOn, now) {
  if (sim.nest.active) return drawNest(g, sim.nest, now);
  if (!wallpaper) drawWallpaper();
  g.drawImage(wallpaper, 0, 0, SCREEN.w, SCREEN.h);
  const { win, goal, cursor } = sim;
  g.textBaseline = 'middle';

  if (!sim.done.move) {
    g.beginPath();
    g.roundRect(goal.x, goal.y, win.w, win.h, 12);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fill();
    g.setLineDash([12, 9]);
    g.lineWidth = 3;
    g.strokeStyle = '#fff';
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#fff';
    g.font = `600 24px ${FONT}`;
    g.textAlign = 'right';
    g.fillText('창을 여기로', goal.x + win.w - 20, goal.y + win.h - 26);
  }

  const { icon } = sim;
  if (sim.pressedButton === 'nest' || inside(cursor, icon)) rounded(g, icon, 10, 'rgba(255,255,255,.28)');
  tinyComputer(g, icon.x + 33, icon.y + 10, 1.4, '#c08a2c');
  g.save();
  g.shadowColor = 'rgba(0,0,0,.7)';
  g.shadowBlur = 6;
  g.fillStyle = '#fff';
  g.font = `600 23px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('컴퓨터 속', icon.x + icon.w / 2, icon.y + 94);
  g.fillText('컴퓨터', icon.x + icon.w / 2, icon.y + 118);
  g.restore();

  // 작업 표시줄
  g.fillStyle = 'rgba(14,20,30,.82)';
  g.fillRect(0, SCREEN.h - 40, SCREEN.w, 40);
  rounded(g, { x: 12, y: SCREEN.h - 33, w: 26, h: 26 }, 6, BLUE);
  g.fillStyle = '#fff';
  g.font = `600 17px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('글', 25, SCREEN.h - 19);
  rounded(g, { x: 50, y: SCREEN.h - 34, w: 104, h: 28 }, 6, 'rgba(255,255,255,.16)');
  g.fillStyle = '#fff';
  g.fillText('메모장', 102, SCREEN.h - 19);
  g.textAlign = 'right';
  const time = new Date().toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  g.fillText(time, SCREEN.w - 16, SCREEN.h - 19);
  rounded(g, { x: SCREEN.w - 172, y: SCREEN.h - 33, w: 44, h: 26 }, 5, '#fff');
  g.fillStyle = '#14202e';
  g.textAlign = 'center';
  g.fillText(sim.lang === 'ko' ? '한' : 'EN', SCREEN.w - 150, SCREEN.h - 19);
  if (sim.caps) {
    g.fillStyle = '#fff';
    g.fillText('Caps', SCREEN.w - 204, SCREEN.h - 19);
  }

  // 메모장
  g.save();
  g.shadowColor = 'rgba(8,14,24,.5)';
  g.shadowBlur = 34;
  g.shadowOffsetY = 12;
  rounded(g, win, 12, '#fbfbfa');
  g.restore();
  g.save();
  g.beginPath();
  g.roundRect(win.x, win.y, win.w, win.h, 12);
  g.clip();
  g.fillStyle = sim.drag ? '#dbe6ff' : '#eceef1';
  g.fillRect(win.x, win.y, win.w, TITLE_H);
  g.fillStyle = '#d3d7dc';
  g.fillRect(win.x, win.y + TITLE_H - 1, win.w, 1);
  g.restore();
  g.fillStyle = '#1b222b';
  g.font = `600 22px ${FONT}`;
  g.textAlign = 'left';
  g.fillText('메모장', win.x + 18, win.y + TITLE_H / 2 + 1);
  const b = sim.clearButton;
  rounded(g, b, 7, sim.pressedButton ? '#1f4fb5' : inside(cursor, b) ? '#4a84f5' : BLUE);
  g.fillStyle = '#fff';
  g.font = `600 19px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('모두 지우기', b.x + b.w / 2, b.y + b.h / 2 + 1);
  g.textAlign = 'left';
  drawText(g, sim, caretOn);

  g.save();
  g.shadowColor = 'rgba(0,0,0,.45)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  g.beginPath();
  for (const [x, y] of [[0, 0], [0, 32], [8, 25], [14, 38], [20, 35], [14, 23], [24, 22]]) g.lineTo(cursor.x + x, cursor.y + y);
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
  g.restore();
  g.lineWidth = 2;
  g.strokeStyle = '#101418';
  g.stroke();
}

function drawText(g, { win, preview }, caretOn) {
  const size = 32;
  const line = 45;
  const left = win.x + 20;
  const top = win.y + TITLE_H + 38;
  const right = win.x + win.w - 20;
  g.save();
  g.beginPath();
  g.rect(win.x, win.y + TITLE_H, win.w, win.h - TITLE_H);
  g.clip();
  g.font = `600 ${size}px ${FONT}`;
  g.textBaseline = 'alphabetic';

  const spots = [];
  let x = left;
  let row = 0;
  for (const ch of preview.text) {
    const w = ch === '\n' ? 0 : g.measureText(ch).width;
    if (x + w > right) { x = left; row++; }
    spots.push({ ch, x, row, w });
    x += w;
    if (ch === '\n') { x = left; row++; }
  }
  const caret = spots[preview.caret] ?? { x, row };
  const scroll = Math.max(0, caret.row - 4) * line;
  const yOf = (r) => top + r * line - scroll;

  if (!preview.text) {
    g.fillStyle = '#737b85';
    g.fillText('여기에 글자가 나타나요', left + 6, top);
  }
  g.fillStyle = '#161b22';
  spots.forEach((s, i) => {
    if (s.ch !== '\n') g.fillText(s.ch, s.x, yOf(s.row));
    if (i < preview.caret && i >= preview.caret - preview.composing) {
      g.fillStyle = BLUE;
      g.fillRect(s.x, yOf(s.row) + 8, s.w, 3);
      g.fillStyle = '#161b22';
    }
  });
  if (caretOn) {
    g.fillStyle = BLUE;
    g.fillRect(caret.x, yOf(caret.row) - size + 5, 3, size + 2);
  }
  g.restore();
}
