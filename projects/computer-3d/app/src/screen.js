// 모델 모니터에 보이는 화면을 캔버스에 그린다.
import { SCREEN, TITLE_H, inside } from './sim.js';

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
const INK = '#1b1a18';
const BLUE = '#2338d6';

export function drawScreen(g, sim, caretOn) {
  g.fillStyle = '#b9c0ea';
  g.fillRect(0, 0, SCREEN.w, SCREEN.h);
  const { win, goal, cursor } = sim;

  if (!sim.done.move) {
    g.setLineDash([12, 9]);
    g.lineWidth = 3;
    g.strokeStyle = BLUE;
    g.strokeRect(goal.x, goal.y, win.w, win.h);
    g.setLineDash([]);
    g.fillStyle = BLUE;
    g.font = `600 24px ${FONT}`;
    g.textAlign = 'right';
    g.textBaseline = 'alphabetic';
    g.fillText('창을 여기로', goal.x + win.w - 18, goal.y + win.h - 18);
    g.textAlign = 'left';
  }

  g.fillStyle = 'rgba(27,26,24,.18)';
  g.fillRect(win.x + 8, win.y + 8, win.w, win.h);
  g.fillStyle = '#fff';
  g.fillRect(win.x, win.y, win.w, win.h);
  g.fillStyle = sim.drag ? BLUE : INK;
  g.fillRect(win.x, win.y, win.w, TITLE_H);
  g.fillStyle = '#fff';
  g.font = `600 24px ${FONT}`;
  g.textBaseline = 'middle';
  g.fillText('메모장', win.x + 16, win.y + TITLE_H / 2 + 1);

  const b = sim.clearButton;
  const hot = inside(cursor, b);
  g.fillStyle = sim.pressedButton ? '#9aa3e6' : hot ? '#dfe2fb' : '#fff';
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = INK;
  g.font = `600 21px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('모두 지우기', b.x + b.w / 2, b.y + b.h / 2 + 1);
  g.textAlign = 'left';

  drawText(g, sim, caretOn);

  g.fillStyle = INK;
  g.font = `600 22px ${FONT}`;
  g.textBaseline = 'alphabetic';
  const mode = sim.lang === 'ko' ? '한글' : 'English';
  g.fillText(mode + (sim.caps ? ' · Caps' : ''), 20, SCREEN.h - 18);

  g.beginPath();
  for (const [x, y] of [[0, 0], [0, 32], [8, 25], [14, 38], [20, 35], [14, 23], [24, 22]]) g.lineTo(cursor.x + x, cursor.y + y);
  g.closePath();
  g.fillStyle = INK;
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = '#fff';
  g.stroke();
}

function drawText(g, { win, preview }, caretOn) {
  const size = 34;
  const line = 46;
  const left = win.x + 18;
  const top = win.y + TITLE_H + 36;
  const right = win.x + win.w - 18;
  g.save();
  g.beginPath();
  g.rect(win.x, win.y + TITLE_H, win.w, win.h - TITLE_H);
  g.clip();
  g.font = `500 ${size}px ${FONT}`;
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
  const end = { x, row };
  const caret = spots[preview.caret] ?? end;
  const scroll = Math.max(0, caret.row - 4) * line;
  const yOf = (r) => top + r * line - scroll;

  if (!preview.text) {
    g.fillStyle = '#77736c';
    g.fillText('여기에 글자가 나타나요', left + 6, top);
  }
  g.fillStyle = INK;
  spots.forEach((s, i) => {
    if (s.ch !== '\n') g.fillText(s.ch, s.x, yOf(s.row));
    if (i < preview.caret && i >= preview.caret - preview.composing) {
      g.fillStyle = BLUE;
      g.fillRect(s.x, yOf(s.row) + 8, s.w, 3);
      g.fillStyle = INK;
    }
  });
  if (caretOn) {
    g.fillStyle = BLUE;
    g.fillRect(caret.x, yOf(caret.row) - size + 5, 3, size + 2);
  }
  g.restore();
}
