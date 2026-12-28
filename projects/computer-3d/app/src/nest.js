// 컴퓨터 속 컴퓨터. 안쪽 컴퓨터를 켤 때마다 고장이 붙고, 과열되면 전부 꺼진다. 규칙만 있고 그리지는 않는다.
import { KEYS } from './layout.js';

export const VIEW = { w: 1024, h: 576 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/**
 * 고장 목록. tier는 나오는 시기(1 쉬움, 2 보통, 3 어려움)다.
 * 섞여 나올 때는 kind가 서로 다른 것끼리만 붙는다: 관문, 버튼, 커서, 화면
 */
export const FAULTS = {
  blue: { kind: 'gate', tier: 1, name: '블루스크린이 떠요' },
  popup: { kind: 'gate', tier: 1, name: '오류창이 쌓였어요' },
  update: { kind: 'gate', tier: 1, name: '하필 지금 업데이트해요' },
  password: { kind: 'gate', tier: 1, name: '비밀번호를 물어봐요' },
  ad: { kind: 'gate', tier: 1, name: '광고가 나와요' },
  glitch: { kind: 'view', tier: 1, name: '그래픽이 깨졌어요' },
  decoy: { kind: 'target', tier: 1, name: '가짜 버튼이 섞였어요' },
  captcha: { kind: 'gate', tier: 2, name: '컴퓨터인지 의심받아요' },
  power: { kind: 'gate', tier: 2, name: '모니터가 꺼져요' },
  flee: { kind: 'target', tier: 2, name: '버튼이 도망가요' },
  bounce: { kind: 'target', tier: 2, name: '버튼이 떠다녀요' },
  shrink: { kind: 'target', tier: 2, name: '버튼이 점점 작아져요' },
  clones: { kind: 'cursor', tier: 2, name: '커서가 네 개예요' },
  dark: { kind: 'view', tier: 2, name: '화면 조명이 나갔어요' },
  sway: { kind: 'view', tier: 2, name: '화면이 뱃멀미를 해요' },
  mirror: { kind: 'cursor', tier: 3, name: '커서가 좌우로 거꾸로 가요' },
  lag: { kind: 'cursor', tier: 3, name: '커서가 0.5초 늦어요' },
  slip: { kind: 'cursor', tier: 3, name: '커서가 얼음 위예요' },
  flip: { kind: 'view', tier: 3, name: '화면이 뒤집혔어요' },
  pixel: { kind: 'view', tier: 3, name: '화질이 옛날로 갔어요' },
};
export const FAULT_COUNT = Object.keys(FAULTS).length;
const DECK = { 1: 3, 2: 4, 3: 3 }; // 시기마다 하나씩만 나오는 대수
const FIRST_FAULT = 3;
const DOUBLE_FROM = 13;
const TRIPLE_FROM = 18;

export const POPUPS = [
  '오류: 오류가 없습니다.',
  '컴퓨터가 컴퓨터를 발견했습니다.',
  '이 창을 닫는 중에 창이 열렸습니다.',
  '프린터가 외로워합니다.',
  '확인을 확인해 주세요.',
  '메모리가 뭘 하려던 건지 잊었습니다.',
  '휴지통이 꽉 차서 기분이 좋습니다.',
  '마우스에게 치즈가 필요합니다.',
];
const BLUE_KEYS = ['KeyG', 'KeyJ', 'KeyT', 'KeyN', 'KeyL', 'KeyV', 'KeyE'];
const PASSWORDS = [['ㅋㅋㅋ', 'KeyZ'], ['ㅎㅎㅎ', 'KeyG'], ['ㄴㄴㄴ', 'KeyS'], ['ㅁㅁㅁ', 'KeyA'], ['ㅠㅠㅠ', 'KeyB']];
const FAKE_LABELS = ['컴퓨터 켜개', '컴퓨티 켜기', '컴푸터 켜기', '컴퓨터 커기', '검퓨터 켜기'];
const NOT_COMPUTERS = ['microwave', 'toaster', 'fridge', 'washer'];

const LAG = 0.5;
const BOOT = 1.3;
const POP_EACH = 0.2;
const DELAY = { blue: 3, power: 2 }; // 안심시킨 뒤에 나타나는 관문
const UPDATE_PIXELS = 2200;
export const AD_SECONDS = 5;
const SHRINK_SECONDS = 28;

export const BLAST_AFTER = 33; // 이 대수를 넘어가려 하면 바깥 컴퓨터까지 터진다
const FUSE = 2.4;

export const limitFor = (depth) => Math.max(50, 92 - depth * 2);

export class Nest {
  phase = 'off'; // off, boot, play, crash, result, fuse(터지기 직전), gone(터진 뒤 등 뒤의 컴퓨터)
  depth = 1;
  best = 1;
  reached = 1;
  cursor = { x: 512, y: 300 };
  faults = [];
  popups = [];
  decoys = [];
  gate = null; // 풀어야 버튼이 나오는 관문. on이 되면 화면을 가린다
  found = new Set(); // 지금까지 만난 고장
  version = 0;
  onEvent = () => {};

  constructor(best = 1, random = Math.random) {
    this.best = Number.isInteger(best) && best > 0 ? best : 1;
    this.random = random;
  }

  get active() { return this.phase !== 'off'; }
  get heat() { return this.phase === 'play' ? clamp(this.time / this.limit, 0, 1) : ['crash', 'fuse'].includes(this.phase) ? 1 : 0; }
  get blocked() { return this.gate?.on ? this.gate.type : null; }
  /** 그림이 계속 움직이는 상태인지 */
  get lively() { return this.phase !== 'play' || ['bounce', 'sway', 'slip'].some((f) => this.has(f)); }
  has(fault) { return this.phase === 'play' && this.faults.includes(fault); }

  /** practice: 33대째부터 맛보기. 기록에 남지 않는다. */
  start(practice = false) {
    this.practice = practice;
    this.blasted = false;
    this.reached = 1;
    this.newRecord = false;
    this.deck = this.#shuffleDeck();
    this.#enter(practice ? BLAST_AFTER : 2);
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
    } else if (this.phase === 'play') this.#play(dt);
    else if (this.phase === 'fuse' && this.time >= FUSE) {
      this.phase = 'gone';
      this.blasted = true;
      this.cursor = { x: 300, y: 300 };
      this.version++;
      this.onEvent('explode');
    }
    else if (this.phase === 'crash') {
      // 안쪽부터 하나씩 꺼진다. 깊어도 3초를 넘기지 않는다.
      const each = Math.min(POP_EACH, 2 / this.reached);
      const left = Math.max(1, this.reached - Math.floor(Math.max(0, this.time - 0.9) / each));
      if (left !== this.depth) { this.depth = left; this.version++; this.onEvent('pop'); }
      if (left === 1) { this.phase = 'result'; this.version++; }
    }
  }

  move(dx, dy) {
    if (this.phase === 'result' || this.phase === 'gone') return this.#move(dx, dy);
    if (this.phase !== 'play') return;
    if (this.blocked === 'update') this.#shake(Math.abs(dx) + Math.abs(dy));
    if (this.has('mirror')) dx = -dx;
    // 뒤집힌 화면에서는 그림이 통째로 돌아가므로 커서도 거꾸로 보인다
    if (this.has('lag')) this.queue.push({ at: this.time + LAG, dx, dy });
    else if (this.has('slip')) {
      this.slide.x += dx * 1.5;
      this.slide.y += dy * 1.5;
      this.#move(dx * 0.5, dy * 0.5);
    } else this.#move(dx, dy);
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
    if (hit.id === 'next' && this.depth === BLAST_AFTER && !this.blasted) {
      this.phase = 'fuse';
      this.time = 0;
      this.onEvent('fuse');
    } else if (hit.id === 'next' || hit.id === 'beyond') this.#enter(this.depth + 1);
    else if (hit.id === 'off') {
      this.onEvent('off');
      if (this.depth <= 2) this.stop();
      else this.#enter(this.depth - 1);
    } else if (hit.id === 'again') this.start(this.practice);
    else if (hit.id === 'close') this.stop();
    else if (hit.id === 'skip') this.#solve();
    else if (hit.popup) {
      this.popups.splice(this.popups.indexOf(hit.popup), 1);
      this.onEvent('close');
    } else if (hit.fake) {
      this.decoys.splice(this.decoys.indexOf(hit), 1);
      this.#penalty(5);
    } else if (hit.what) this.#answer(hit);
  }

  key(code) {
    if (!this.active) return false;
    this.version++;
    const { gate } = this;
    if (this.blocked === 'blue') {
      if (code === gate.key) this.#solve();
      else { gate.wrong++; this.onEvent('error'); }
    } else if (this.blocked === 'password') {
      if (code === gate.key) {
        gate.typed++;
        if (gate.typed === gate.word.length) this.#solve();
        else this.onEvent('close');
      } else { gate.typed = 0; gate.wrong++; this.onEvent('error'); }
    }
    return true;
  }

  /** 3D 본체의 전원 버튼. 꺼진 모니터를 살렸으면 true */
  power() {
    if (this.blocked !== 'power') return false;
    this.#solve();
    return true;
  }

  get blueKeyName() {
    const { en, ko } = KEYS.get(this.gate.key);
    return `${en.toUpperCase()}(${ko})`;
  }

  get resultButtons() {
    return [{ id: 'again', x: 262, y: 402, w: 260, h: 84 }, { id: 'close', x: 552, y: 402, w: 210, h: 84 }];
  }

  get beyondButton() { return { id: 'beyond', x: 312, y: 390, w: 400, h: 96 }; }

  get skipButton() { return { id: 'skip', x: 700, y: 446, w: 290, h: 84 }; }

  static popupButton(p) { return { x: p.x + p.w - 156, y: p.y + p.h - 78, w: 136, h: 58 }; }

  #pick(list) { return list[Math.floor(this.random() * list.length)]; }

  #shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** 시기마다 고장을 섞어 뽑는다. 아직 못 만난 고장이 먼저 나온다. */
  #shuffleDeck() {
    return Object.entries(DECK).flatMap(([tier, count]) => {
      const all = this.#shuffle(Object.keys(FAULTS).filter((f) => FAULTS[f].tier === Number(tier)));
      const chosen = [...all.filter((f) => !this.found.has(f)), ...all.filter((f) => this.found.has(f))].slice(0, count);
      return this.#shuffle(chosen);
    });
  }

  #pickFaults(depth) {
    if (depth < FIRST_FAULT) return [];
    if (depth < DOUBLE_FROM) return [this.deck[depth - FIRST_FAULT]];
    const kinds = this.#shuffle(['gate', 'target', 'cursor', 'view']).slice(0, depth < TRIPLE_FROM ? 2 : 3);
    return kinds.map((kind) => this.#pick(Object.keys(FAULTS).filter((f) => FAULTS[f].kind === kind)));
  }

  #enter(depth) {
    this.depth = depth;
    this.phase = 'boot';
    this.time = 0;
    this.limit = limitFor(depth);
    this.faults = this.practice && depth <= BLAST_AFTER ? [] : this.#pickFaults(depth);
    this.fresh = this.faults.filter((f) => !this.found.has(f));
    if (!this.practice) for (const f of this.faults) this.found.add(f);
    this.queue = [];
    this.slide = { x: 0, y: 0 };
    this.press = null;
    this.cursor = { x: 512, y: 300 };
    if (depth > this.reached) this.reached = depth;
    if (depth > this.best && !this.practice) { this.best = depth; this.newRecord = true; }

    const uses = (f) => this.faults.includes(f);
    const left = this.random() < 0.5;
    const y = 120 + this.random() * 210;
    this.next = { id: 'next', x: left ? 90 : 664, y, w: 270, h: 150 };
    this.offButton = { id: 'off', x: left ? 780 : 90, y: y > 225 ? 130 : 400, w: 150, h: 72 };
    this.flees = uses('flee') ? 2 : 0;
    this.drift = { x: 110, y: 80 };

    this.decoys = [];
    if (uses('decoy')) {
      const spots = this.#shuffle([[70, 80], [684, 80], [70, 350], [684, 350]]);
      [this.next.x, this.next.y] = spots[0];
      const labels = this.#shuffle(FAKE_LABELS);
      this.decoys = spots.slice(1).map(([x, fy], i) => ({ id: `fake${i}`, fake: true, label: labels[i], x, y: fy, w: 270, h: 150 }));
      Object.assign(this.offButton, { x: 437, y: 440 });
    }

    this.popups = [];
    if (uses('popup')) {
      const texts = this.#shuffle(POPUPS);
      for (let i = 0; i < 3; i++) {
        const w = 440, h = 200;
        this.popups.push({ text: texts[i], w, h, x: clamp(this.next.x - 80 + i * 34, 10, VIEW.w - w - 10), y: clamp(this.next.y - 50 + i * 30, 60, VIEW.h - h - 10) });
      }
    }
    const type = this.faults.find((f) => FAULTS[f].kind === 'gate' && f !== 'popup');
    this.gate = type ? this.#makeGate(type) : null;
    this.version++;
    this.onEvent('boot');
  }

  #makeGate(type) {
    const gate = { type, on: !DELAY[type], solved: false, wrong: 0, since: 0 };
    if (type === 'blue') gate.key = this.#pick(BLUE_KEYS);
    if (type === 'password') { [gate.word, gate.key] = this.#pick(PASSWORDS); gate.typed = 0; }
    if (type === 'update') gate.done = 0;
    if (type === 'captcha') {
      const kinds = this.#shuffle(['computer', 'computer', ...this.#shuffle([...NOT_COMPUTERS, ...NOT_COMPUTERS]).slice(0, 4)]);
      gate.tiles = kinds.map((what, i) => ({ id: `tile${i}`, what, chosen: false, x: 182 + (i % 3) * 230, y: 190 + Math.floor(i / 3) * 175, w: 200, h: 155 }));
    }
    return gate;
  }

  #play(dt) {
    const { gate } = this;
    if (gate && !gate.on && !gate.solved && this.time > DELAY[gate.type]) {
      gate.on = true;
      this.press = null;
      this.version++;
      this.onEvent('error');
    }
    if (gate?.on) gate.since += dt;
    while (this.queue.length && this.queue[0].at <= this.time) {
      const { dx, dy } = this.queue.shift();
      this.#move(dx, dy);
    }
    if (this.has('slip') && Math.hypot(this.slide.x, this.slide.y) > 1) {
      this.#move(this.slide.x * dt, this.slide.y * dt);
      const keep = Math.exp(-1.6 * dt);
      this.slide.x *= keep;
      this.slide.y *= keep;
    }
    if (!this.blocked) {
      const t = this.next;
      if (this.has('bounce')) {
        t.x += this.drift.x * dt;
        t.y += this.drift.y * dt;
        if (t.x < 0 || t.x + t.w > VIEW.w) { this.drift.x *= -1; t.x = clamp(t.x, 0, VIEW.w - t.w); }
        if (t.y < 50 || t.y + t.h > VIEW.h) { this.drift.y *= -1; t.y = clamp(t.y, 50, VIEW.h - t.h); }
      }
      if (this.has('shrink')) {
        const s = Math.max(0.32, 1 - 0.68 * (this.time / SHRINK_SECONDS));
        const [cx, cy] = [t.x + t.w / 2, t.y + t.h / 2];
        Object.assign(t, { w: 270 * s, h: 150 * s, x: cx - 135 * s, y: cy - 75 * s });
      }
    }
    if (this.time >= this.limit) {
      this.phase = 'crash';
      this.depth = this.reached; // 뒤로 물러나 있었어도 가장 안쪽부터 꺼진다
      this.time = 0;
      this.version++;
      this.onEvent('crash');
    }
  }

  #solve() {
    this.gate.on = false;
    this.gate.solved = true;
    this.version++;
    this.onEvent('fixed');
  }

  #penalty(seconds) {
    this.time += seconds;
    this.onEvent('error');
  }

  #shake(pixels) {
    this.version++;
    this.gate.done = Math.min(1, this.gate.done + pixels / UPDATE_PIXELS);
    if (this.gate.done >= 1) this.#solve();
  }

  #answer(tile) {
    if (tile.chosen) return;
    if (tile.what !== 'computer') { this.gate.wrong++; this.#penalty(4); return; }
    tile.chosen = true;
    if (this.gate.tiles.every((t) => t.chosen || t.what !== 'computer')) this.#solve();
    else this.onEvent('close');
  }

  #move(dx, dy) {
    this.version++;
    const c = this.cursor;
    c.x = clamp(c.x + dx, 0, VIEW.w - 1);
    c.y = clamp(c.y + dy, 0, VIEW.h - 1);
    if (this.phase !== 'play' || !this.flees || this.blocked || this.popups.length) return;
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
    const at = (list) => list.find((b) => inside(c, b)) ?? null;
    if (this.phase === 'result') return at(this.resultButtons);
    if (this.phase === 'gone') return at([this.beyondButton]);
    if (this.phase !== 'play') return null;
    if (this.blocked === 'ad') return this.gate.since >= AD_SECONDS ? at([this.skipButton]) : null;
    if (this.blocked === 'captcha') return at(this.gate.tiles);
    if (this.blocked) return null;
    const top = this.popups.findLast((p) => inside(c, p));
    if (top) return inside(c, Nest.popupButton(top)) ? { id: `popup-${top.text}`, popup: top } : null;
    return at([this.next, ...this.decoys, this.offButton]);
  }
}
