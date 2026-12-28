// 컴퓨터 속 컴퓨터. 안쪽 컴퓨터를 켤 때마다 고장과 함정이 붙는다. 한 번 틀리면 죽어서 저장 지점으로 돌아간다.
// 한 판 안에서는 같은 대수가 늘 똑같이 나온다. 그래서 죽으면서 외울 수 있다. 규칙만 있고 그리지는 않는다.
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
const DECK = { 1: 2, 2: 2, 3: 1 }; // 시기마다 하나씩만 나오는 대수
const FIRST_FAULT = 3;
const DOUBLE_FROM = 8;
const TRIPLE_FROM = 14;

/** 함정: 당연해 보이는 행동을 하면 죽는다. 미리 알려 주지 않고, 죽은 뒤에야 흔적이 남는다. */
export const TRAPS = ['bomb', 'crush', 'swap', 'ask', 'watch', 'chaser', 'edge'];
const TWO_TRAPS_FROM = 20;
export const CHECKPOINT_EVERY = 5;
export const checkpointFor = (depth) => depth - ((depth - 2) % CHECKPOINT_EVERY);
export const DEATHS = {
  bomb: '바탕화면에 지뢰가 있었어요',
  crush: '온도계가 떨어졌어요',
  swap: '켜기인 척하는 끄기였어요',
  ask: '질문을 끝까지 읽으세요',
  watch: '움직이는 걸 들켰어요',
  chaser: '검은 커서에게 잡혔어요',
  edge: '화면 끝은 뜨거워요',
  decoy: '맞춤법이 틀렸어요',
  captcha: '그건 컴퓨터가 아니에요. 서운해하네요',
  ad: '광고를 끝까지 안 봤어요',
  blue: '그 키가 아니에요. 더 삐졌어요',
  password: '비밀번호가 틀렸어요',
  heat: '너무 뜨거워서 꺼졌어요',
};
export const BOMB_R = 42;
export const EDGE = 26;
export const CRUSH_SECONDS = 0.9;
const CHASER_SPEED = 32;
const CATCH = 26;
const WATCH = { every: 5, open: 1.7, grace: 0.4 };
const SETTLE = 0.7; // 관문을 푼 직후 커서가 가운데에서 잠깐 멈추는 시간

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
const DEAD_SECONDS = 1.3;
const DELAY = { blue: 3, power: 2 }; // 안심시킨 뒤에 나타나는 관문
const UPDATE_PIXELS = 3000;
export const AD_SECONDS = 5;
const SHRINK_SECONDS = 18;

export const BLAST_AFTER = 33; // 이 대수를 넘어가려 하면 바깥 컴퓨터까지 터진다
const FUSE = 2.4;

export const limitFor = (depth) => Math.max(40, 66 - depth);

/** 점 p와 선분 ab 사이의 거리. 빠르게 지나가도 지뢰를 건너뛰지 못하게 한다. */
function nearPath(p, a, b) {
  const [vx, vy] = [b.x - a.x, b.y - a.y];
  const k = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
  return Math.hypot(a.x + vx * k - p.x, a.y + vy * k - p.y);
}

export class Nest {
  phase = 'off'; // off, boot, play, dead, result, fuse(터지기 직전), gone(터진 뒤 등 뒤의 컴퓨터)
  depth = 1;
  best = 1;
  reached = 1;
  cursor = { x: 512, y: 300 };
  faults = [];
  popups = [];
  decoys = [];
  traps = [];
  deaths = 0;
  gate = null; // 풀어야 버튼이 나오는 관문. on이 되면 화면을 가린다
  found = new Set(); // 지금까지 만난 고장
  version = 0;
  onEvent = () => {};

  constructor(best = 1, random = Math.random) {
    this.best = Number.isInteger(best) && best > 0 ? best : 1;
    this.random = random;
  }

  get active() { return this.phase !== 'off'; }
  get heat() { return this.phase === 'play' ? clamp(this.time / this.limit, 0, 1) : ['dead', 'fuse'].includes(this.phase) ? 1 : 0; }
  get blocked() { return this.gate?.on ? this.gate.type : null; }
  /** 관문이나 창을 다루는 동안에는 함정이 쉰다 */
  get calm() { return Boolean(this.blocked || this.popups.length || this.asking); }
  trap(name) { return this.phase === 'play' && this.traps.includes(name); }
  get checkpoint() { return this.practice ? Math.max(BLAST_AFTER, checkpointFor(this.depth)) : checkpointFor(this.depth); }
  /** 감시하는 눈이 떠 있으면 'open', 곧 뜰 참이면 'soon' */
  get eye() {
    if (!this.trap('watch') || this.calm) return null;
    const t = this.trapTime % WATCH.every;
    return t > WATCH.every - WATCH.open ? 'open' : t > WATCH.every - WATCH.open - 0.8 ? 'soon' : 'shut';
  }

  /** 그림이 계속 움직이는 상태인지 */
  get lively() { return this.phase !== 'play' || ['bounce', 'sway', 'slip'].some((f) => this.has(f)) || this.traps.some((t) => ['crush', 'watch', 'chaser'].includes(t)); }
  has(fault) { return this.phase === 'play' && this.faults.includes(fault); }

  /** practice: 33대째부터 맛보기. 기록에 남지 않는다. */
  start(practice = false) {
    this.practice = practice;
    this.blasted = false;
    this.reached = 1;
    this.newRecord = false;
    this.deaths = 0;
    this.stages = new Map();
    this.#dice = () => this.random();
    this.deck = this.#shuffleDeck();
    this.trapBag = ['bomb', ...this.#shuffle(TRAPS.filter((t) => t !== 'bomb'))];
    this.#enter(practice ? BLAST_AFTER : 2);
  }

  /** 그만두고 기록을 본다 */
  quit() {
    if (this.phase === 'result' || (this.reached <= 2 && !this.deaths)) return this.stop();
    this.phase = 'result';
    this.cursor = { x: 512, y: 340 };
    this.press = null;
    this.version++;
  }

  stop() {
    this.phase = 'off';
    this.depth = 1;
    this.version++;
  }

  tick(dt) {
    if (!this.active) return;
    this.time += dt;
    if (this.phase === 'boot' && this.time >= this.bootTime) {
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
    else if (this.phase === 'dead') {
      // 저장 지점까지 안쪽부터 하나씩 꺼진다
      const left = Math.max(this.returnTo, this.diedAt - Math.floor(Math.max(0, this.time - DEAD_SECONDS) / 0.12));
      if (left !== this.depth) { this.depth = left; this.version++; this.onEvent('pop'); }
      if (this.time >= DEAD_SECONDS && left === this.returnTo) this.#enter(left, true);
    }
  }

  move(dx, dy) {
    if (this.phase === 'result' || this.phase === 'gone') return this.#move(dx, dy);
    if (this.phase !== 'play' || this.time < this.settled) return;
    if (this.eye === 'open' && this.trapTime % WATCH.every > WATCH.every - WATCH.open + WATCH.grace) {
      this.seen += Math.hypot(dx, dy);
      if (this.seen > 8) return this.#die('watch');
    } else this.seen = 0;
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
    if (hit.id === 'next' && this.trap('swap')) return this.#die('swap');
    if (hit.id === 'yes') return this.#die('ask');
    const forward = hit.id === (this.trap('swap') ? 'off' : 'next');
    if (forward && this.trap('ask')) { this.asking = true; this.onEvent('error'); return; }
    if ((forward || hit.id === 'no') && this.depth === BLAST_AFTER && !this.blasted) {
      this.phase = 'fuse';
      this.time = 0;
      this.onEvent('fuse');
    } else if (forward || hit.id === 'no' || hit.id === 'beyond') this.#enter(this.depth + 1);
    else if (hit.id === 'off') {
      this.onEvent('off');
      if (this.depth <= 2) this.quit();
      else this.#enter(this.depth - 1);
    } else if (hit.id === 'again') this.start(this.practice);
    else if (hit.id === 'close') this.stop();
    else if (hit.id === 'skip') this.gate.since >= AD_SECONDS ? this.#solve() : this.#die('ad');
    else if (hit.popup) {
      this.popups.splice(this.popups.indexOf(hit.popup), 1);
      if (!this.popups.length) this.#settle();
      this.onEvent('close');
    } else if (hit.fake) this.#die('decoy');
    else if (hit.what) this.#answer(hit);
  }

  key(code) {
    if (!this.active) return false;
    this.version++;
    const { gate } = this;
    if (this.blocked === 'blue') {
      if (code === gate.key) this.#solve();
      else this.#die('blue');
    } else if (this.blocked === 'password') {
      if (code === gate.key) {
        gate.typed++;
        if (gate.typed === gate.word.length) this.#solve();
        else this.onEvent('close');
      } else this.#die('password');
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

  get askButtons() {
    return [{ id: 'yes', x: 322, y: 330, w: 180, h: 76 }, { id: 'no', x: 522, y: 330, w: 180, h: 76 }];
  }

  get skipButton() { return { id: 'skip', x: 700, y: 446, w: 290, h: 84 }; }

  static popupButton(p) { return { x: p.x + p.w - 156, y: p.y + p.h - 78, w: 136, h: 58 }; }

  /** 이 판의 이 대수에서만 쓰는 난수. 다시 와도 똑같이 나온다. */
  #dice = () => this.random();
  #pick(list) { return list[Math.floor(this.#dice() * list.length)]; }

  #shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.#dice() * (i + 1));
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

  #stage(depth) {
    if (!this.stages.has(depth)) {
      this.#dice = () => this.random();
      const plain = this.practice && depth <= BLAST_AFTER;
      const faults = plain ? [] : this.#pickFaults(depth);
      const bag = this.trapBag;
      const traps = plain || !bag.length ? [] : [bag[(depth - 2) % bag.length]];
      if (traps.length && depth >= TWO_TRAPS_FROM) traps.push(bag[(depth + 1) % bag.length]);
      // 미끄러지는 커서로는 화면 끝을 피할 수 없다
      if (faults.includes('slip') && traps.includes('edge')) traps[traps.indexOf('edge')] = traps.includes('bomb') ? 'ask' : 'bomb';
      this.stages.set(depth, { seed: 1 + Math.floor(this.random() * 2147483645), faults, traps, graves: [], causes: new Set() });
    }
    return this.stages.get(depth);
  }

  #die(cause) {
    const { graves, causes } = this.stage;
    causes.add(cause);
    if (!this.calm) graves.push({ ...this.cursor });
    this.deaths++;
    this.cause = cause;
    this.diedAt = this.depth;
    this.returnTo = this.checkpoint;
    this.phase = 'dead';
    this.time = 0;
    this.press = null;
    this.version++;
    this.onEvent('dead');
  }

  /** 창이나 관문을 치운 직후: 커서를 가운데로 돌리고 잠깐 멈춘다. 숨은 함정에 억울하게 닿지 않게 한다. */
  #settle() {
    this.settled = this.time + SETTLE;
    this.cursor = { x: 512, y: 300 };
    this.queue = [];
    this.slide = { x: 0, y: 0 };
  }

  #enter(depth, again = false) {
    this.stage = this.#stage(depth);
    let { seed } = this.stage;
    this.#dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.bootTime = again ? 0.7 : BOOT;
    this.settled = 0;
    this.trapTime = 0;
    this.seen = 0;
    this.asking = false;
    this.crush = null;
    this.depth = depth;
    this.phase = 'boot';
    this.time = 0;
    this.limit = limitFor(depth);
    this.faults = this.stage.faults;
    this.traps = this.stage.traps;
    this.fresh = this.faults.filter((f) => !this.found.has(f));
    if (!this.practice) for (const f of this.faults) this.found.add(f);
    this.queue = [];
    this.slide = { x: 0, y: 0 };
    this.press = null;
    this.cursor = { x: 512, y: 300 };
    if (depth > this.reached) this.reached = depth;
    if (depth > this.best && !this.practice) { this.best = depth; this.newRecord = true; }

    const uses = (f) => this.faults.includes(f);
    const left = this.#dice() < 0.5;
    const y = 120 + this.#dice() * 210;
    this.next = { id: 'next', x: left ? 90 : 664, y, w: 270, h: 150 };
    this.offButton = { id: 'off', x: left ? 780 : 90, y: y > 225 ? 130 : 400, w: 150, h: 72 };
    this.flees = uses('flee') ? 3 : 0;
    this.drift = { x: 170, y: 125 };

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
      for (let i = 0; i < 5; i++) {
        const w = 440, h = 200;
        this.popups.push({ text: texts[i], w, h, x: clamp(this.next.x - 80 + i * 26, 10, VIEW.w - w - 10), y: clamp(this.next.y - 60 + i * 28, 60, VIEW.h - h - 10) });
      }
    }
    // 지뢰는 버튼으로 가는 직선 위에, 검은 커서는 버튼 반대편 구석에 있다
    const to = this.traps.includes('swap') ? this.offButton : this.next;
    const mid = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
    this.bomb = { x: 512 + (mid.x - 512) * 0.38, y: 300 + (mid.y - 300) * 0.38 };
    this.chaser = { x: mid.x < 512 ? 960 : 60, y: mid.y < 330 ? 540 : 90 };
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
    if (!this.calm && this.time >= this.settled) {
      this.trapTime += dt;
      if (this.#springTraps(dt)) return;
    }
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
      this.#die('heat');
    }
  }

  /** 시간에 따라 움직이는 함정. 죽었으면 true */
  #springTraps(dt) {
    const c = this.cursor;
    if (this.trap('chaser')) {
      const [dx, dy] = [c.x - this.chaser.x, c.y - this.chaser.y];
      const far = Math.hypot(dx, dy);
      if (far < CATCH) { this.#die('chaser'); return true; }
      this.chaser.x += (dx / far) * CHASER_SPEED * dt;
      this.chaser.y += (dy / far) * CHASER_SPEED * dt;
    }
    if (this.trap('crush')) {
      // 버튼 위쪽에 들어서면 온도계가 떨어진다. 한 번 떨어지면 끝이다.
      const t = this.traps.includes('swap') ? this.offButton : this.next;
      if (!this.crush && c.x > t.x - 50 && c.x < t.x + t.w + 50) { this.crush = { x: t.x - 50, w: t.w + 100, time: 0 }; this.onEvent('error'); }
      const f = this.crush;
      if (f && !f.done) {
        f.time += dt;
        if (f.time >= CRUSH_SECONDS) {
          f.done = true;
          if (c.x > f.x && c.x < f.x + f.w) { this.#die('crush'); return true; }
          this.onEvent('bump');
        }
      }
    }
    return false;
  }

  #solve() {
    this.gate.on = false;
    this.gate.solved = true;
    this.#settle();
    this.version++;
    this.onEvent('fixed');
  }

  #shake(pixels) {
    this.version++;
    this.gate.done = Math.min(1, this.gate.done + pixels / UPDATE_PIXELS);
    if (this.gate.done >= 0.9 && !this.gate.undone) {
      // 다 됐다 싶을 때 한 번 되돌린다
      this.gate.undone = true;
      this.gate.done = 0.4;
      this.onEvent('error');
    }
    if (this.gate.done >= 1) this.#solve();
  }

  #answer(tile) {
    if (tile.chosen) return;
    if (tile.what !== 'computer') return this.#die('captcha');
    tile.chosen = true;
    if (this.gate.tiles.every((t) => t.chosen || t.what !== 'computer')) this.#solve();
    else this.onEvent('close');
  }

  #move(dx, dy) {
    this.version++;
    const c = this.cursor;
    const from = { ...c };
    c.x = clamp(c.x + dx, 0, VIEW.w - 1);
    c.y = clamp(c.y + dy, 0, VIEW.h - 1);
    if (this.phase === 'play' && !this.calm && this.time >= this.settled) {
      if (this.trap('edge') && (c.x < EDGE || c.x > VIEW.w - EDGE || c.y > VIEW.h - EDGE || c.y < 50)) return this.#die('edge');
      if (this.trap('bomb') && nearPath(this.bomb, from, c) < BOMB_R) return this.#die('bomb');
    }
    if (this.phase !== 'play' || !this.flees || this.blocked || this.popups.length) return;
    const t = this.next;
    if (!inside(c, { x: t.x - 40, y: t.y - 40, w: t.w + 80, h: t.h + 80 })) return;
    // 커서 반대쪽으로 달아난다. 두 번 뛰면 지친다.
    this.flees--;
    t.x = c.x < VIEW.w / 2 ? 664 : 90;
    t.y = 120 + this.#dice() * 210;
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
    if (this.asking) return at(this.askButtons);
    if (this.blocked === 'ad') return at([this.skipButton]);
    if (this.blocked === 'captcha') return at(this.gate.tiles);
    if (this.blocked) return null;
    const top = this.popups.findLast((p) => inside(c, p));
    if (top) return inside(c, Nest.popupButton(top)) ? { id: `popup-${top.text}`, popup: top } : null;
    return at([this.next, ...this.decoys, this.offButton]);
  }
}
