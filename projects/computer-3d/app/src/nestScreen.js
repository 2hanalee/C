// 컴퓨터 속 컴퓨터를 모니터 캔버스에 그린다.
import { AD_SECONDS, BOMB_R, CRUSH_SECONDS, DEATHS, EDGE, FAULTS, FAULT_COUNT, Nest, VIEW } from './nest.js';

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
function pointer(g, { x, y }, color = '#fff', rim = '#101418') {
  g.beginPath();
  for (const [a, b] of [[0, 0], [0, 40], [10, 31], [17, 47], [25, 43], [18, 28], [31, 27]]) g.lineTo(x + a, y + b);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = rim;
  g.stroke();
  g.fillStyle = color;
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
    g.fillRect(262, 300, 500 * Math.min(1, nest.time / nest.bootTime), 14);
    if (nest.faults.length) text(g, `고장: ${nest.faults.map((f) => FAULTS[f].name).join(', ')}`, W / 2, 370, nest.faults.length > 2 ? 24 : 32, '#ffd45e', 'center');
    if (nest.fresh.length) text(g, '처음 보는 고장이에요!', W / 2, 430, 30, '#fff', 'center');
    if (depth === nest.checkpoint && !nest.practice) text(g, '여기는 저장 지점. 죽으면 여기로 돌아와요', W / 2, 490, 30, '#8fe3b0', 'center');
    return;
  }
  if (nest.blocked) return GATES[nest.blocked](g, nest);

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

  drawTraces(g, nest);
  const pressed = nest.press?.id;
  button(g, nest.offButton, '끄기', pressed === 'off', '#2a3038', '#fff', 32);
  for (const fake of nest.decoys) powerCard(g, fake, fake.label, pressed === fake.id, depth);
  const tired = nest.faults.includes('flee') && !nest.flees;
  const garbled = nest.has('glitch') && !nest.decoys.length && !nest.has('decoy');
  powerCard(g, nest.next, garbled ? '컴퓨붥 켜긿' : tired ? '헉헉… 켜기' : '컴퓨터 켜기', pressed === 'next', depth, nest.has('decoy') ? false : nest.trap('swap'));

  for (const p of nest.popups) {
    box(g, { ...p, x: p.x + 6, y: p.y + 8 }, 8, 'rgba(0,0,0,.4)');
    box(g, p, 8, '#f1f2f3');
    box(g, { ...p, h: 40 }, 8, '#b3261e');
    text(g, '알림', p.x + 16, p.y + 21, 26, '#fff');
    text(g, p.text, p.x + 20, p.y + 80, 25, '#14181d');
    button(g, Nest.popupButton(p), '확인', pressed === `popup-${p.text}`, BLUE, '#fff', 28);
  }
}

/** '컴퓨터 켜기' 버튼. 작아지는 고장 때문에 크기를 네모에 맞춘다. */
function powerCard(g, r, label, pressed, depth, off = false) {
  const s = r.w / 270;
  g.save();
  g.translate(r.x, r.y);
  g.scale(s, s);
  box(g, { x: 0, y: 6, w: 270, h: 150 }, 14, 'rgba(0,0,0,.35)');
  if (pressed) g.translate(0, 5);
  box(g, { x: 0, y: 0, w: 270, h: 150 }, 14, '#fff');
  tinyComputer(g, 93, 14, 1.4, off ? '#14181d' : ground(depth + 1)); // 속이는 버튼은 그림 속 화면이 꺼져 있다
  text(g, label, 135, 118, 36, '#14181d', 'center');
  g.restore();
}

/** 이 대수에서 죽으면서 알아낸 것만 보여 준다 */
function drawTraces(g, nest) {
  const { graves, causes } = nest.stage;
  if (causes.has('edge')) {
    g.lineWidth = EDGE * 2;
    g.strokeStyle = '#ff4b1f';
    g.strokeRect(0, 50, W, H - 50);
  }
  if (causes.has('bomb')) {
    g.beginPath();
    g.arc(nest.bomb.x, nest.bomb.y, BOMB_R, 0, 7);
    g.fillStyle = 'rgba(10,12,16,.45)';
    g.fill();
  }
  for (const { x, y } of graves.slice(-6)) {
    text(g, '×', x, y, 52, '#14181d', 'center');
    text(g, '여기서 죽음', x, y + 32, 20, '#fff', 'center');
  }
}

function drawTraps(g, nest) {
  if (nest.trap('chaser') && !nest.calm) {
    const { x, y } = nest.chaser;
    pointer(g, { x, y }, '#101418', '#ff4b1f');
  }
  const { crush, eye } = nest;
  if (crush && !crush.done) {
    const y = (H - 90) * (crush.time / CRUSH_SECONDS) ** 2;
    g.fillStyle = '#12161b';
    g.fillRect(crush.x, y, crush.w, 66);
    g.fillStyle = '#ff4b33';
    g.fillRect(crush.x + 16, y + 22, crush.w - 32, 18);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const s = crush.w / 10;
      g.moveTo(crush.x + i * s, y + 66);
      g.lineTo(crush.x + (i + 0.5) * s, y + 92);
      g.lineTo(crush.x + (i + 1) * s, y + 66);
    }
    g.fillStyle = '#c9d0d7';
    g.fill();
  }
  if (eye) {
    // 감시하는 눈: 감겨 있다가 뜨면 움직이면 안 된다
    const open = eye === 'open' ? 1 : eye === 'soon' ? 0.35 : 0.06;
    g.beginPath();
    g.ellipse(W / 2, 108, 62, 40 * open + 2, 0, 0, 7);
    g.fillStyle = '#fff';
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#101418';
    g.stroke();
    if (open > 0.3) { g.beginPath(); g.arc(W / 2, 108, 24 * open, 0, 7); g.fillStyle = '#ff2a12'; g.fill(); }
    if (eye !== 'shut') text(g, eye === 'open' ? '움직이면 죽어요!' : '눈을 뜨려고 해요', W / 2, 176, 32, '#fff', 'center');
  }
  if (nest.asking) {
    fill(g, 'rgba(6,8,12,.55)');
    const r = { x: 262, y: 160, w: 500, h: 280 };
    box(g, r, 10, '#f1f2f3');
    box(g, { ...r, h: 46 }, 10, BLUE);
    text(g, '확인', r.x + 18, r.y + 24, 28, '#fff');
    text(g, '컴퓨터를 켜지 말까요?', W / 2, 262, 42, '#14181d', 'center');
    const [yes, no] = nest.askButtons;
    button(g, yes, '예', nest.press?.id === 'yes', BLUE, '#fff', 36);
    button(g, no, '아니요', nest.press?.id === 'no', '#fff', '#14181d', 36);
  }
}

const fill = (g, color) => { g.fillStyle = color; g.fillRect(0, 0, W, H); };

/** 관문마다 화면 전체를 차지하는 그림 */
const GATES = {
  blue(g, nest) {
    fill(g, '#1747b8');
    text(g, '컴퓨터가 삐졌습니다', 70, 130, 64, '#fff');
    text(g, `너무 깊이 들어와서 ${nest.depth}대째 컴퓨터가 멈췄어요.`, 70, 220, 32, '#fff');
    text(g, `달래려면 키보드에서 ${nest.blueKeyName} 키를 누르세요.`, 70, 310, 40, '#fff');
    text(g, '다른 키를 누르면 더 삐져요. 기회는 한 번', 70, 400, 30, '#cfe0ff');
  },
  update(g, { gate }) {
    fill(g, '#15604a');
    const p = Math.floor(gate.done * 100);
    const line = gate.undone && p < 55 ? '업데이트를 되돌리는 중… 다시 흔들어요' : p < 25 ? '3D 마우스를 마구 흔들면 빨라져요' : p < 50 ? '좋아요, 더 흔들어요!' : p < 75 ? '컴퓨터가 어지러워하지만 계속해요' : '거의 다 됐어요. 진짜예요';
    text(g, `업데이트 ${p}%`, W / 2, 180, 84, '#fff', 'center');
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(162, 270, 700, 34);
    g.fillStyle = '#ffd45e';
    g.fillRect(162, 270, 700 * gate.done, 34);
    text(g, line, W / 2, 370, 38, '#fff', 'center');
    text(g, '전원을 끄지 마세요. 어차피 못 꺼요.', W / 2, 440, 28, '#cfe9df', 'center');
  },
  password(g, { gate, depth }) {
    fill(g, ground(depth));
    fill(g, 'rgba(10,14,20,.55)');
    text(g, '비밀번호를 입력하세요', 90, 130, 54, '#fff');
    box(g, { x: 90, y: 210, w: 480, h: 96 }, 10, '#fff');
    text(g, '●'.repeat(gate.typed), 116, 260, 52, '#14181d');
    text(g, '한 글자라도 틀리면 끝이에요', 90, 360, 32, '#fff');
    g.save();
    g.translate(780, 300);
    g.rotate(0.09);
    box(g, { x: -150, y: -140, w: 300, h: 290 }, 4, '#ffe169');
    text(g, '비밀번호 (비밀!)', 0, -88, 32, '#3a3210', 'center');
    text(g, gate.word, 0, 10, 92, '#14181d', 'center');
    text(g, '절대 보지 마시오', 0, 100, 30, '#3a3210', 'center');
    g.restore();
  },
  power(g) {
    fill(g, '#050608');
    text(g, '신호 없음', W / 2, 200, 72, '#e8eaed', 'center');
    text(g, '진짜 본체의 동그란 전원 버튼을 눌러 주세요', W / 2, 310, 40, '#ffd45e', 'center');
    text(g, '모니터 말고 오른쪽 본체요', W / 2, 380, 30, '#aab1b9', 'center');
  },
  ad(g, nest) {
    fill(g, '#ffd21f');
    text(g, '컴퓨터가 부족하세요?', 60, 100, 60, '#14181d');
    text(g, '컴퓨터 안에 컴퓨터를 넣으세요!', 60, 175, 44, '#14181d');
    for (let i = 0; i < 4; i++) tinyComputer(g, 80 + i * 150, 270 - i * 14, 2.1 - i * 0.35, ground(i + 2));
    text(g, '한 대 값에 열두 대. 전기 요금은 별도.', 60, 480, 28, '#4d3f00');
    const left = Math.ceil(AD_SECONDS - nest.gate.since);
    if (left > 0) text(g, `${left}초 남음`, 845, 424, 28, '#14181d', 'center');
    button(g, nest.skipButton, '건너뛰기', nest.press?.id === 'skip', '#14181d', '#fff', 38);
  },
  captcha(g, nest) {
    fill(g, '#e9ecef');
    g.fillStyle = BLUE;
    g.fillRect(0, 0, W, 150);
    text(g, '컴퓨터를 모두 고르세요 (2개)', 60, 60, 50, '#fff');
    text(g, '하나라도 틀리면 컴퓨터가 아닌 걸로 볼게요', 60, 114, 28, '#fff');
    for (const t of nest.gate.tiles) {
      box(g, t, 8, t.chosen ? '#bfe6c8' : nest.press?.id === t.id ? '#d5dbe2' : '#fff');
      g.save();
      g.translate(t.x + t.w / 2, t.y + t.h / 2);
      APPLIANCES[t.what](g);
      g.restore();
      if (t.chosen) text(g, '맞음', t.x + t.w - 12, t.y + 22, 24, '#14602a', 'right');
    }
  },
};

/** 확인 화면의 가전제품. 일부러 컴퓨터와 헷갈리게 생겼다. */
const APPLIANCES = {
  computer(g) { tinyComputer(g, -60, -50, 2, '#3f7f6a'); },
  microwave(g) {
    box(g, { x: -75, y: -45, w: 150, h: 90 }, 8, '#2a3038');
    box(g, { x: -65, y: -35, w: 95, h: 70 }, 4, '#59646f');
    for (let i = 0; i < 3; i++) box(g, { x: 42, y: -30 + i * 23, w: 22, h: 14 }, 3, '#c9d0d7');
  },
  toaster(g) {
    box(g, { x: -34, y: -58, w: 26, h: 40 }, 6, '#c98b45');
    box(g, { x: 8, y: -58, w: 26, h: 40 }, 6, '#c98b45');
    box(g, { x: -64, y: -32, w: 128, h: 82 }, 18, '#b5523b');
    box(g, { x: 66, y: -16, w: 12, h: 24 }, 3, '#14181d');
  },
  fridge(g) {
    box(g, { x: -38, y: -68, w: 76, h: 136 }, 6, '#8fa3b3');
    g.fillStyle = '#14181d';
    g.fillRect(-38, -22, 76, 4);
    g.fillRect(20, -52, 6, 22);
    g.fillRect(20, -8, 6, 40);
  },
  washer(g) {
    box(g, { x: -58, y: -65, w: 116, h: 130 }, 6, '#c9d0d7');
    g.beginPath(); g.arc(0, 12, 40, 0, 7); g.fillStyle = '#2a3038'; g.fill();
    g.beginPath(); g.arc(0, 12, 30, 0, 7); g.fillStyle = '#6fa8c9'; g.fill();
    box(g, { x: -46, y: -55, w: 40, h: 14 }, 3, '#2a3038');
  },
};

function drawResult(g, nest) {
  g.fillStyle = '#0d1014';
  g.fillRect(0, 0, W, H);
  text(g, `${nest.deaths}번 죽고 여기까지 왔어요`, W / 2, 80, 40, '#fff', 'center');
  text(g, `${nest.reached}대째`, W / 2, 175, 110, '#fff', 'center');
  text(g, nest.newRecord ? '새 기록이에요!' : `최고 기록은 ${nest.best}대째`, W / 2, 270, 36, nest.newRecord ? '#ffd45e' : '#b9c0c8', 'center');
  text(g, `지금까지 만난 고장 ${nest.found.size}/${FAULT_COUNT}`, W / 2, 335, 32, '#b9c0c8', 'center');
  const [again, close] = nest.resultButtons;
  button(g, again, '다시 들어가기', nest.press?.id === 'again', BLUE, '#fff', 34);
  button(g, close, '그만하기', nest.press?.id === 'close', '#fff', '#14181d', 34);
  pointer(g, nest.cursor);
}

/** 터지기 직전 */
function drawFuse(g, nest) {
  fill(g, '#7a1208');
  const jolt = still ? 0 : Math.sin(nest.time * 38) * 9 * Math.min(1, nest.time);
  text(g, `${nest.depth + 1}대째를 켜는 중`, W / 2 + jolt, 150, 56, '#fff', 'center');
  text(g, nest.time < 1.2 ? '어, 잠깐만요' : '바깥 컴퓨터까지 뜨거워요!', W / 2 - jolt, 285, 78, '#ffd45e', 'center');
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fillRect(162, 390, 700, 40);
  g.fillStyle = '#ff7a2e';
  g.fillRect(162, 390, 700 * Math.min(1, nest.time / 2.2), 40);
}

/** 등 뒤에 있던 컴퓨터 */
function drawBeyond(g, nest) {
  fill(g, '#c08a2c');
  text(g, '밖인 줄 알았죠?', W / 2, 140, 92, '#fff', 'center');
  text(g, '방금 터진 컴퓨터도 컴퓨터 안에 있었어요', W / 2, 260, 44, '#fff', 'center');
  button(g, nest.beyondButton, `${nest.depth + 1}대째 켜기`, nest.press?.id === 'beyond', '#fff', '#14181d', 46);
  pointer(g, nest.cursor);
}

/** 화면을 다시 그려야 하는지 알려 주는 값. 움직임이 있을 때만 자주 바뀐다. */
export function nestStamp(nest, now) {
  if (!['result', 'gone'].includes(nest.phase) && nest.lively) return `n${nest.version}|${Math.floor(now / 33)}`;
  return `n${nest.version}|${Math.floor(now / 250)}`;
}

export function drawNest(g, nest, now) {
  if (nest.phase === 'result') return drawResult(g, nest);
  if (nest.phase === 'gone') return drawBeyond(g, nest);
  if (nest.phase === 'fuse') return drawFuse(g, nest);
  buffer ??= canvas(W, H);
  small ??= canvas(W / 10, H / 10);
  const b = buffer.getContext('2d');
  b.setTransform(1, 0, 0, 1, 0, 0);
  drawDesktop(b, nest, now);
  if (nest.has('dark') && !nest.blocked) {
    const { x, y } = nest.cursor;
    const light = b.createRadialGradient(x, y, 40, x, y, 140);
    light.addColorStop(0, 'rgba(4,5,8,0)');
    light.addColorStop(1, 'rgba(4,5,8,.97)');
    b.fillStyle = light;
    b.fillRect(0, 50, W, H - 50);
  }
  if (nest.phase === 'play' && !nest.blocked) drawTraps(b, nest); // 어두운 화면에서도 함정은 보여야 한다
  if (nest.phase === 'play' && !['blue', 'password', 'power'].includes(nest.blocked)) {
    pointer(b, nest.cursor);
    if (nest.has('clones')) {
      const { x, y } = nest.cursor;
      for (const twin of [{ x: W - x, y }, { x, y: H - y }, { x: (x + 260) % W, y: (y + 170) % H }]) pointer(b, twin);
    }
  }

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

const fillBlack = (g) => { g.fillStyle = '#0b0d10'; g.fillRect(0, 0, W, H); };

function paint(g, nest, r, now) {
  g.save();
  g.beginPath();
  g.rect(r.x, r.y, r.w, r.h);
  g.clip();
  if (nest.phase === 'dead') {
    const off = nest.depth < nest.diedAt;
    g.fillStyle = off ? '#0b0d10' : '#1747b8';
    g.fillRect(r.x, r.y, r.w, r.h);
    const y = r.y + r.h / 2;
    text(g, off ? '픽' : '죽었어요', W / 2, off ? y : y - 80, 90, '#fff', 'center');
    if (!off) {
      text(g, DEATHS[nest.cause], W / 2, y + 10, 40, '#ffd45e', 'center');
      text(g, `${nest.deaths}번째 · ${nest.returnTo}대째로 돌아가요`, W / 2, y + 80, 32, '#cfe0ff', 'center');
    }
    g.restore();
    return;
  }
  g.translate(r.x, r.y);
  g.scale(r.w / W, r.h / H);
  if (nest.has('flip')) { g.translate(W, H); g.rotate(Math.PI); }
  if (nest.has('sway')) {
    fillBlack(g);
    g.translate(W / 2, H / 2);
    g.rotate(still ? 0.22 : 0.3 * Math.sin(nest.time * 0.9));
    g.scale(0.84, 0.84);
    g.translate(-W / 2, -H / 2);
  }
  if (nest.has('pixel') && !nest.blocked) {
    const s = small.getContext('2d');
    s.drawImage(buffer, 0, 0, small.width, small.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(small, 0, 0, W, H);
    g.imageSmoothingEnabled = true;
  } else g.drawImage(buffer, 0, 0);
  if (nest.has('glitch') && !nest.blocked) glitch(g, nest, now);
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
