// 컴퓨터 속 컴퓨터. 안쪽 컴퓨터를 켤 때마다 고장이 붙고, 과열되면 전부 꺼진다. 규칙만 있고 그리지는 않는다.
import { KEYS } from './layout.js';

export const VIEW = { w: 1024, h: 576 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** 대수별로 처음 만나는 고장. 그 뒤로는 섞여서 나온다. */
const FIRST = { 3: 'glitch', 4: 'blue', 5: 'flee', 6: 'popup', 7: 'mirror', 8: 'dark', 9: 'lag', 10: 'flip', 11: 'pixel' };
export const FAULTS = {
  glitch: '그래픽이 깨졌어요',
  blue: '블루스크린이 떠요',
  flee: '버튼이 도망가요',
  popup: '오류창이 쌓였어요',
  mirror: '커서가 좌우로 거꾸로 가요',
  dark: '화면 조명이 나갔어요',
  lag: '커서가 0.5초 늦어요',
  flip: '화면이 뒤집혔어요',
  pixel: '화질이 옛날로 갔어요',
};
export const POPUPS = [
  '오류: 오류가 없습니다.',
  '컴퓨터가 컴퓨터를 발견했습니다.',
  '이 창을 닫는 중에 창이 열렸습니다.',
  '프린터가 외로워합니다.',
  '확인을 확인해 주세요.',
  '메모리가 뭘 하려던 건지 잊었습니다.',
];
const BLUE_KEYS = ['KeyG', 'KeyJ', 'KeyT', 'KeyN', 'KeyL', 'KeyV', 'KeyE'];
const LAG = 0.5;
const BOOT = 1.3;
const BLUE_AFTER = 3;
const POP_EACH = 0.2;

export const limitFor = (depth) => Math.max(50, 92 - depth * 2);

export class Nest {
  phase = 'off'; // off, boot, play, crash, result
  depth = 1;
  best = 1;
  reached = 1;
  cursor = { x: 512, y: 300 };
  version = 0;
  onEvent = () => {};

  constructor(best = 1, random = Math.random) {
    this.best = Number.isInteger(best) && best > 0 ? best : 1;
    this.random = random;
  }

  get active() { return this.phase !== 'off'; }
  get heat() { return this.phase === 'play' ? clamp(this.time / this.limit, 0, 1) : this.phase === 'crash' ? 1 : 0; }
  has(fault) { return this.phase === 'play' && this.faults.includes(fault); }

  start() {
    this.reached = 1;
    this.newRecord = false;
    this.#enter(2);
  }

  stop() {
    this.phase = 'off';
    this.depth = 1;
    this.version++;
  }

  tick(dt) {
    if (!this.active) return;
    this.time += dt;
    if (this.phase === 'boot' && this.time >= BOOT) {
      this.phase = 'play';
      this.time = 0;
      this.version++;
    } else if (this.phase === 'play') {
      while (this.queue.length && this.queue[0].at <= this.time) {
        const { dx, dy } = this.queue.shift();
        this.#move(dx, dy);
      }
      if (this.blue === 'waiting' && this.time > BLUE_AFTER) {
        this.blue = 'on';
        this.press = null;
        this.version++;
        this.onEvent('error');
      }
      if (this.time >= this.limit) {
        this.phase = 'crash';
        this.time = 0;
        this.version++;
        this.onEvent('crash');
      }
    } else if (this.phase === 'crash') {
      // 안쪽부터 하나씩 꺼진다. 깊어도 3초를 넘기지 않는다.
      const each = Math.min(POP_EACH, 2 / this.reached);
      const left = Math.max(1, this.reached - Math.floor(Math.max(0, this.time - 0.9) / each));
      if (left !== this.depth) { this.depth = left; this.version++; this.onEvent('pop'); }
      if (left === 1) { this.phase = 'result'; this.version++; }
    }
  }

  move(dx, dy) {
    if (this.phase === 'result') return this.#move(dx, dy);
    if (this.phase !== 'play') return;
    if (this.has('mirror')) dx = -dx;
    // 뒤집힌 화면에서는 그림이 통째로 돌아가므로 커서도 거꾸로 보인다
    if (this.has('lag')) this.queue.push({ at: this.time + LAG, dx, dy });
    else this.#move(dx, dy);
  }

  down() {
    this.version++;
    this.press = this.#hit();
  }

  up() {
    this.version++;
    const hit = this.#hit();
    const same = hit && this.press && hit.id === this.press.id;
    this.press = null;
    if (!same) return;
    if (hit.id === 'next') this.#enter(this.depth + 1);
    else if (hit.id === 'off') {
      this.onEvent('off');
      if (this.depth <= 2) this.stop();
      else this.#enter(this.depth - 1);
    } else if (hit.id === 'again') this.start();
    else if (hit.id === 'close') this.stop();
    else if (hit.popup) {
      this.popups.splice(this.popups.indexOf(hit.popup), 1);
      this.onEvent('close');
    }
  }

  key(code) {
    if (!this.active) return false;
    this.version++;
    if (this.phase === 'play' && this.blue === 'on') {
      if (code === this.blueKey) { this.blue = 'fixed'; this.onEvent('fixed'); }
      else { this.wrongKeys++; this.onEvent('error'); }
    }
    return true;
  }

  get blueKeyName() {
    const { en, ko } = KEYS.get(this.blueKey);
    return `${en.toUpperCase()}(${ko})`;
  }

  get resultButtons() {
    return [{ id: 'again', x: 262, y: 372, w: 260, h: 84 }, { id: 'close', x: 552, y: 372, w: 210, h: 84 }];
  }

  static popupButton(p) { return { x: p.x + p.w - 156, y: p.y + p.h - 78, w: 136, h: 58 }; }

  #enter(depth) {
    this.depth = depth;
    this.phase = 'boot';
    this.time = 0;
    this.limit = limitFor(depth);
    this.faults = this.#pickFaults(depth);
    this.queue = [];
    this.press = null;
    this.cursor = { x: 512, y: 300 };
    if (depth > this.reached) this.reached = depth;
    if (depth > this.best) { this.best = depth; this.newRecord = true; }

    const left = this.random() < 0.5;
    const y = 120 + this.random() * 210;
    this.next = { id: 'next', x: left ? 90 : 664, y, w: 270, h: 150 };
    this.offButton = { id: 'off', x: left ? 780 : 90, y: y > 225 ? 130 : 400, w: 150, h: 72 };
    this.flees = this.faults.includes('flee') ? 2 : 0;
    this.blue = this.faults.includes('blue') ? 'waiting' : null;
    this.blueKey = BLUE_KEYS[Math.floor(this.random() * BLUE_KEYS.length)];
    this.wrongKeys = 0;
    this.popups = [];
    if (this.faults.includes('popup')) {
      const first = Math.floor(this.random() * POPUPS.length);
      for (let i = 0; i < 3; i++) {
        const w = 440, h = 200;
        this.popups.push({ text: POPUPS[(first + i) % POPUPS.length], w, h, x: clamp(this.next.x - 80 + i * 34, 10, VIEW.w - w - 10), y: clamp(y - 50 + i * 30, 60, VIEW.h - h - 10) });
      }
    }
    this.version++;
    this.onEvent('boot');
  }

  #pickFaults(depth) {
    if (depth < 3) return [];
    if (FIRST[depth]) return [FIRST[depth]];
    const pool = Object.keys(FAULTS);
    const count = depth < 16 ? 2 : 3;
    return Array.from({ length: count }, () => pool.splice(Math.floor(this.random() * pool.length), 1)[0]);
  }

  #move(dx, dy) {
    this.version++;
    const c = this.cursor;
    c.x = clamp(c.x + dx, 0, VIEW.w - 1);
    c.y = clamp(c.y + dy, 0, VIEW.h - 1);
    if (this.phase !== 'play' || !this.flees || this.blue === 'on' || this.popups.length) return;
    const t = this.next;
    if (!inside(c, { x: t.x - 40, y: t.y - 40, w: t.w + 80, h: t.h + 80 })) return;
    // 커서 반대쪽으로 달아난다. 두 번 뛰면 지친다.
    this.flees--;
    t.x = c.x < VIEW.w / 2 ? 664 : 90;
    t.y = 120 + this.random() * 210;
    this.offButton.x = t.x === 90 ? 780 : 90;
    this.offButton.y = t.y > 225 ? 130 : 400;
    this.onEvent('flee');
  }

  #hit() {
    const c = this.cursor;
    if (this.phase === 'result') return this.resultButtons.find((b) => inside(c, b)) ?? null;
    if (this.phase !== 'play' || this.blue === 'on') return null;
    const top = this.popups.findLast((p) => inside(c, p));
    if (top) return inside(c, Nest.popupButton(top)) ? { id: `popup-${top.text}`, popup: top } : null;
    return [this.next, this.offButton].find((b) => inside(c, b)) ?? null;
  }
}
