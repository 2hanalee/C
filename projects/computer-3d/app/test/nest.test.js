import test from 'node:test';
import assert from 'node:assert/strict';
import { FAULTS, Nest, limitFor, AD_SECONDS, BLAST_AFTER, CHECKPOINT_EVERY, TRAPS, checkpointFor } from '../src/nest.js';

const make = (best) => { let s = 5; return new Nest(best, () => (s = (s * 16807) % 2147483647) / 2147483647); };
const boot = (n) => { n.tick(2); assert.equal(n.phase, 'play'); };
const goTo = (n, r) => Object.assign(n.cursor, { x: r.x + r.w / 2, y: r.y + r.h / 2 });
const click = (n, r) => { goTo(n, r); n.down(); n.up(); };
/** 그 대수까지 규칙대로 들어간다 */
function dive(n, depth) {
  if (!n.active) n.start();
  boot(n);
  while (n.depth < depth) {
    clear(n);
    forward(n);
    if (n.phase === 'fuse') { n.tick(2.5); click(n, n.beyondButton); }
    boot(n);
  }
}
/** 함정을 아는 사람처럼 다음 컴퓨터로 간다 */
function forward(n) {
  click(n, n.trap('swap') ? n.offButton : n.next);
  if (n.asking) click(n, n.askButtons[1]);
}
/** 관문과 오류창을 정해진 방법으로 푼다 */
function clear(n) {
  if (n.gate && !n.gate.solved) {
    if (!n.gate.on) n.tick(3.1);
    const { gate } = n;
    if (gate.type === 'blue') n.key(gate.key);
    if (gate.type === 'password') for (const _ of gate.word) n.key(gate.key);
    if (gate.type === 'power') assert.equal(n.power(), true);
    if (gate.type === 'update') for (let i = 0; i < 200 && !gate.solved; i++) n.move(i % 2 ? 30 : -30, 0);
    if (gate.type === 'ad') { n.tick(AD_SECONDS + 0.1); click(n, n.skipButton); }
    if (gate.type === 'captcha') for (const t of gate.tiles.filter((t) => t.what === 'computer')) click(n, t);
    assert.equal(gate.solved, true, gate.type);
  }
  while (n.popups.length) click(n, Nest.popupButton(n.popups.at(-1)));
}
/** 3대째에서 이 고장만 있는 상태로 만든다 */
function only(fault) {
  const n = make();
  n.start();
  n.trapBag = [];
  n.stages.clear();
  n.deck[0] = fault;
  dive(n, 3);
  assert.deepEqual(n.faults, [fault]);
  return n;
}

test('켜면 2대째부터 시작하고, 켜기를 누를 때마다 한 대씩 들어간다', () => {
  const n = make();
  dive(n, 5);
  assert.equal(n.depth, 5);
  assert.equal(n.best, 5);
});
test('어떤 고장이든 풀고 다음 컴퓨터로 갈 수 있다', () => {
  for (const fault of Object.keys(FAULTS)) {
    const n = only(fault);
    clear(n);
    forward(n);
    assert.equal(n.depth, 4, fault);
  }
});
test('7대째까지 하나, 8대째부터 둘, 14대째부터 종류가 다른 셋', () => {
  const n = make();
  n.start();
  const seen = new Set();
  for (let d = 3; d <= 30; d++) {
    dive(n, d);
    assert.equal(n.faults.length, d < 8 ? 1 : d < 14 ? 2 : 3, `${d}대째`);
    assert.equal(new Set(n.faults.map((f) => FAULTS[f].kind)).size, n.faults.length);
    if (d < 8) seen.add(n.faults[0]);
  }
  assert.equal(seen.size, 5);
});
const respawn = (n) => { for (let i = 0; i < 60 && n.phase === 'dead'; i++) n.tick(0.1); assert.equal(n.phase, 'boot'); };
test('과열되면 저장 지점으로 돌아가고, 그만두면 기록이 나온다', () => {
  const n = make();
  dive(n, 4);
  n.tick(limitFor(4) + 0.1);
  assert.equal(n.phase, 'dead');
  assert.equal(n.cause, 'heat');
  respawn(n);
  assert.equal(n.depth, 2);
  n.quit();
  assert.equal(n.phase, 'result');
  assert.equal(n.reached, 4);
  assert.equal(n.deaths, 1);
  assert.equal(n.newRecord, true);
  click(n, n.resultButtons[0]);
  assert.equal(n.depth, 2);
  assert.equal(n.best, 4);
  assert.equal(n.deaths, 0);
});
test('저장 지점은 5대마다 있고, 한 판 안에서는 죽고 와도 똑같이 나온다', () => {
  assert.deepEqual([2, 6, 7, 11, 12, 33].map(checkpointFor), [2, 2, 7, 7, 12, 32]);
  assert.equal(CHECKPOINT_EVERY, 5);
  const n = make();
  dive(n, 9);
  const seen = JSON.stringify([n.faults, n.traps, n.next, n.offButton, n.decoys, n.popups, n.bomb]);
  n.tick(100);
  respawn(n);
  assert.equal(n.depth, 7);
  dive(n, 9);
  assert.equal(JSON.stringify([n.faults, n.traps, n.next, n.offButton, n.decoys, n.popups, n.bomb]), seen);
});
test('끄기는 한 대 뒤로, 2대째에서는 밖으로 나온다', () => {
  const n = only('glitch');
  click(n, n.offButton);
  assert.equal(n.depth, 2);
  boot(n);
  click(n, n.offButton);
  assert.equal(n.phase, 'result');
  click(n, n.resultButtons[1]);
  assert.equal(n.active, false);
});
test('블루스크린은 정해진 키로만 풀리고, 그동안 클릭은 안 된다', () => {
  const n = only('blue');
  n.tick(3.1);
  assert.equal(n.blocked, 'blue');
  click(n, n.next);
  assert.equal(n.depth, 3);
  n.key(n.gate.key);
  assert.equal(n.blocked, null);
  const m = only('blue');
  m.tick(3.1);
  m.key('Space');
  assert.equal(m.cause, 'blue');
});
test('비밀번호는 한 글자만 틀려도 죽는다', () => {
  const n = only('password');
  n.key(n.gate.key);
  n.key('Space');
  assert.equal(n.cause, 'password');
});
test('광고를 5초 전에 건너뛰면 죽는다', () => {
  const n = only('ad');
  click(n, n.skipButton);
  assert.equal(n.cause, 'ad');
});
test('전원 버튼은 모니터가 꺼졌을 때만 듣는다', () => {
  const n = only('power');
  assert.equal(n.power(), false);
  n.tick(2.1);
  assert.equal(n.power(), true);
});
test('가짜 버튼과 가전제품을 누르면 죽는다', () => {
  const n = only('decoy');
  click(n, n.decoys[0]);
  assert.equal(n.cause, 'decoy');
  const m = only('captcha');
  click(m, m.gate.tiles.find((t) => t.what !== 'computer'));
  assert.equal(m.cause, 'captcha');
});
test('업데이트는 다 됐다 싶을 때 한 번 되돌아간다', () => {
  const n = only('update');
  while (!n.gate.undone) n.move(20, 0);
  assert.ok(n.gate.done < 0.5);
  clear(n);
});

/** 고장 없이 이 함정만 있는 3대째. 손으로 미는 것처럼 움직인다. */
function trapped(trap) {
  const n = make();
  n.start();
  n.trapBag = [];
  n.stages.clear();
  n.deck[0] = 'glitch';
  boot(n);
  n.trapBag = [trap];
  forward(n);
  boot(n);
  assert.deepEqual(n.traps, [trap]);
  return n;
}
function walk(n, x, y, watchful = false) {
  for (let i = 0; i < 2000 && n.phase === 'play'; i++) {
    const [dx, dy] = [x - n.cursor.x, y - n.cursor.y];
    const far = Math.hypot(dx, dy);
    if (far < 1) return;
    if (!(watchful && n.eye && n.eye !== 'shut')) n.move(dx * Math.min(1, 5 / far), dy * Math.min(1, 5 / far));
    n.tick(1 / 60);
  }
}
const mid = (r) => [r.x + r.w / 2, r.y + r.h / 2];
const tap = (n) => { n.down(); n.up(); };

test('모르고 곧장 가서 누르면 함정마다 죽는다', () => {
  for (const trap of ['bomb', 'crush', 'swap', 'watch', 'ask']) {
    const n = trapped(trap);
    if (trap === 'watch') n.tick(0.01), n.trapTime = 4.2;
    walk(n, ...mid(n.next));
    for (let i = 0; i < 60 && n.phase === 'play'; i++) n.tick(1 / 60);
    if (n.phase === 'play') tap(n);
    if (n.asking) click(n, n.askButtons[0]);
    assert.equal(n.cause, trap, trap);
    assert.equal(n.deaths, 1);
  }
  const e = trapped('edge');
  walk(e, 1020, 300);
  assert.equal(e.cause, 'edge');
  const c = trapped('chaser');
  for (let i = 0; i < 3000 && c.phase === 'play'; i++) c.tick(1 / 60);
  assert.equal(c.cause, 'chaser');
});
test('알고 하면 함정마다 손으로 밀어서 지나갈 수 있다', () => {
  for (const trap of TRAPS) {
    const n = trapped(trap);
    const [x, y] = mid(n.trap('swap') ? n.offButton : n.next);
    if (trap === 'bomb') { walk(n, 512, y > 300 ? 200 : 400); walk(n, x, y > 300 ? 200 : 400); }
    if (trap === 'crush') {
      const edge = x < 512 ? n.next.x + n.next.w + 50 : n.next.x - 50;
      const side = x < 512 ? -1 : 1;
      walk(n, edge + side * 6, y);
      walk(n, edge - side * 30, y);
      for (let i = 0; i < 60; i++) n.tick(1 / 60);
    }
    walk(n, x, y, true);
    tap(n);
    if (n.asking) click(n, n.askButtons[1]);
    assert.equal(n.depth, 4, `${trap} ${n.phase} ${n.cause}`);
    assert.equal(n.deaths, 0);
  }
});
test('미끄러지는 커서와 화면 끝 함정은 같이 나오지 않는다', () => {
  for (let s = 1; s < 25; s++) {
    let r = s * 7919;
    const n = new Nest(1, () => (r = (r * 16807) % 2147483647) / 2147483647);
    dive(n, 40);
    for (const { faults, traps } of n.stages.values()) {
      assert.ok(!(faults.includes('slip') && traps.includes('edge')));
      assert.equal(new Set(traps).size, traps.length);
    }
  }
});
test('도망가는 버튼은 세 번 뛰고 지친다', () => {
  const n = only('flee');
  for (let i = 0; i < 3; i++) { const x = n.next.x; goTo(n, n.next); n.move(1, 0); assert.notEqual(n.next.x, x); }
  goTo(n, n.next);
  n.move(1, 0);
  n.down(); n.up();
  assert.equal(n.depth, 4);
});
test('떠다니는 버튼과 작아지는 버튼은 화면 안에 남는다', () => {
  for (const fault of ['bounce', 'shrink']) {
    const n = only(fault);
    for (let i = 0; i < 800; i++) {
      n.tick(0.05);
      const { x, y, w, h } = n.next;
      assert.ok(x >= 0 && y >= 50 && x + w <= 1024.01 && y + h <= 576.01 && w > 80, `${fault} ${x},${y},${w}`);
    }
  }
});
test('오류창이 버튼을 가린다', () => {
  const n = only('popup');
  click(n, n.next);
  assert.equal(n.depth, 3);
});
test('거꾸로 가는 커서, 늦는 커서, 미끄러지는 커서', () => {
  const m = only('mirror');
  m.move(50, 0);
  assert.equal(m.cursor.x, 462);
  const l = only('lag');
  l.move(50, 0);
  assert.equal(l.cursor.x, 512);
  l.tick(0.6);
  assert.equal(l.cursor.x, 562);
  const s = only('slip');
  s.move(50, 0);
  const { x } = s.cursor;
  for (let i = 0; i < 40; i++) s.tick(0.05);
  assert.ok(s.cursor.x > x + 30);
});
test('저장된 기록이 이상하면 1로 시작한다', () => {
  assert.equal(make(NaN).best, 1);
  assert.equal(make(-3).best, 1);
  assert.equal(make(7).best, 7);
});
test('켜기와 끄기 버튼은 겹치지 않고 화면 안에 있다', () => {
  const n = make();
  n.start();
  for (let i = 0; i < 200; i++) {
    n.start();
    const [a, b] = [n.next, n.offButton];
    assert.ok(a.x + a.w < b.x || b.x + b.w < a.x);
    for (const r of [a, b]) assert.ok(r.x >= 0 && r.y >= 50 && r.x + r.w <= 1024 && r.y + r.h <= 576);
  }
});

test('33대째를 넘으면 터지고, 등 뒤의 컴퓨터에서 34대째로 이어진다. 한 판에 한 번만 터진다', () => {
  const n = make();
  const events = [];
  n.onEvent = (e) => events.push(e);
  dive(n, BLAST_AFTER);
  clear(n);
  forward(n);
  assert.equal(n.phase, 'fuse');
  n.tick(2.5);
  assert.equal(n.phase, 'gone');
  assert.equal(events.filter((e) => e === 'explode').length, 1);
  n.tick(500); // 돌아보는 동안에는 과열되지 않는다
  assert.equal(n.phase, 'gone');
  click(n, n.beyondButton);
  assert.equal(n.depth, 34);
  assert.equal(n.best, 34);
});
test('맛보기는 33대째에서 고장 없이 시작하고 기록에 남지 않는다', () => {
  const n = make(5);
  n.start(true);
  assert.equal(n.depth, 33);
  assert.deepEqual(n.faults, []);
  boot(n);
  click(n, n.next);
  n.tick(2.5);
  click(n, n.beyondButton);
  assert.equal(n.depth, 34);
  assert.equal(n.best, 5);
  assert.equal(n.found.size, 0);
});
