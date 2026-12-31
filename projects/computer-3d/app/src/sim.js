// 모델 컴퓨터의 상태. 3D 화면과 모니터는 여기서 읽기만 한다.
import { HangulComposer } from './hangul.js';
import { KEYS } from './layout.js';
import { Nest } from './nest.js';

export const SCREEN = { w: 1024, h: 576 };
const TITLE_H = 44;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Sim {
  text = '';
  caret = 0;
  lang = 'ko';
  caps = false;
  shift = false;
  ctrl = false;
  composer = new HangulComposer();
  cursor = { x: 700, y: 300 }; // 패드 안에서만 밀어도 바탕화면 그림에 닿는 자리
  win = { x: 56, y: 60, w: 560, h: 330 };
  goal = { x: 440, y: 206 };
  drag = null;
  pressedButton = null;
  lastClick = null;
  icon = { x: 866, y: 36, w: 158, h: 130 }; // 바탕화면의 '컴퓨터 속 컴퓨터'
  nest = new Nest();
  stats = { keys: 0, lifts: 0 };
  done = { type: false, move: false, clear: false };
  version = 0;

  /** 키를 누른 순간. Shift와 Ctrl은 걸리고, 나머지는 나중에 처리할 입력을 돌려준다. */
  press(code) {
    this.stats.keys++;
    this.version++;
    if (code.startsWith('Shift')) this.shift = !this.shift;
    else if (code === 'ControlLeft') this.ctrl = !this.ctrl;
    else {
      const event = { code, shift: this.shift, ctrl: this.ctrl };
      this.shift = this.ctrl = false;
      return event;
    }
    return null;
  }

  /** 입력이 CPU까지 도착해 글자로 바뀌는 순간 */
  apply({ code, shift, ctrl }) {
    if (this.nest.key(code)) return;
    this.version++;
    const key = KEYS.get(code);
    if (code === 'Lang') {
      this.#commit();
      this.lang = this.lang === 'ko' ? 'en' : 'ko';
    } else if (code === 'CapsLock') this.caps = !this.caps;
    else if (code === 'Backspace') this.#backspace(ctrl);
    else if (code === 'Enter') this.#insert('\n');
    else if (code === 'Space') this.#insert(' ');
    else if (code === 'Tab') this.#insert('    ');
    else if (code.startsWith('Arrow')) this.#arrow(code);
    else if (ctrl) return; // 이 시제품의 단축키는 Ctrl+지우기뿐이다
    else if (this.lang === 'ko' && key.ko) this.#put(this.composer.input(shift ? key.koShift : key.ko));
    else {
      const upper = key.ko ? shift !== this.caps : shift;
      this.#insert(upper ? key.shift : key.en);
    }
    if (this.preview.text.includes('안녕 Hello')) this.done.type = true;
  }

  /** 화면에 보일 글. 조합 중인 글자를 커서 자리에 끼워 넣는다. */
  get preview() {
    const cur = this.composer.current;
    return {
      text: this.text.slice(0, this.caret) + cur + this.text.slice(this.caret),
      caret: this.caret + cur.length,
      composing: cur.length,
    };
  }

  get clearButton() {
    const { x, y, w } = this.win;
    return { x: x + w - 132, y: y + 6, w: 124, h: TITLE_H - 12 };
  }

  moveCursor(dx, dy) {
    if (this.nest.active) return this.nest.move(dx, dy);
    this.version++;
    const c = this.cursor;
    c.x = clamp(c.x + dx, 0, SCREEN.w - 1);
    c.y = clamp(c.y + dy, 0, SCREEN.h - 1);
    if (this.drag) {
      this.win.x = clamp(c.x - this.drag.x, 0, SCREEN.w - this.win.w);
      this.win.y = clamp(c.y - this.drag.y, 0, SCREEN.h - this.win.h);
    }
  }

  buttonDown() {
    if (this.nest.active) return this.nest.down();
    this.version++;
    const c = this.cursor;
    this.lastClick = { ...c };
    if (inside(c, this.clearButton)) this.pressedButton = 'clear';
    else if (inside(c, { ...this.win, h: TITLE_H })) this.drag = { x: c.x - this.win.x, y: c.y - this.win.y };
    else if (!inside(c, this.win) && inside(c, this.icon)) this.pressedButton = 'nest';
  }

  buttonUp() {
    if (this.nest.active) return this.nest.up();
    this.version++;
    if (this.pressedButton === 'clear' && inside(this.cursor, this.clearButton)) {
      if (this.preview.text) this.done.clear = true;
      this.composer.flush();
      this.text = '';
      this.caret = 0;
    }
    if (this.drag && Math.hypot(this.win.x - this.goal.x, this.win.y - this.goal.y) < 40) {
      Object.assign(this.win, this.goal);
      this.done.move = true;
    }
    const open = this.pressedButton === 'nest' && inside(this.cursor, this.icon);
    this.pressedButton = this.drag = null;
    if (open) this.nest.start();
  }

  #put(str) {
    this.text = this.text.slice(0, this.caret) + str + this.text.slice(this.caret);
    this.caret += str.length;
  }

  #commit() {
    this.#put(this.composer.flush());
  }

  #insert(str) {
    this.#commit();
    this.#put(str);
  }

  #backspace(word) {
    if (word) this.#commit();
    else if (this.composer.backspace()) return;
    const before = this.text.slice(0, this.caret);
    const kept = word ? before.replace(/\S*\s*$/, '') : before.slice(0, -1);
    this.text = kept + this.text.slice(this.caret);
    this.caret = kept.length;
  }

  #arrow(code) {
    this.#commit();
    if (code === 'ArrowUp') this.caret = 0;
    else if (code === 'ArrowDown') this.caret = this.text.length;
    else this.caret = clamp(this.caret + (code === 'ArrowLeft' ? -1 : 1), 0, this.text.length);
  }
}

export const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
export { TITLE_H };
