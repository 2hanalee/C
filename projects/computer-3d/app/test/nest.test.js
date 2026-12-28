import test from 'node:test';
import assert from 'node:assert/strict';
import { FAULTS, Nest, limitFor, AD_SECONDS, BLAST_AFTER } from '../src/nest.js';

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
    click(n, n.next);
    boot(n);
  }
}
/** 관문과 오류창을 정해진 방법으로 푼다 */
function clear(n) {
  if (n.gate && !n.gate.solved) {
    if (!n.gate.on) n.tick(3.1);
    const { gate } = n;
    if (gate.type === 'blue') n.key(gate.key);
    if (gate.type === 'password') for (const _ of gate.word) n.key(gate.key);
    if (gate.type === 'power') assert.equal(n.power(), true);
    if (gate.type === 'update') for (let i = 0; i < 80 && !gate.solved; i++) n.move(i % 2 ? 30 : -30, 0);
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
    click(n, n.next);
    assert.equal(n.depth, 4, fault);
  }
});
test('12대째까지 하나씩 겹치지 않고, 13대째부터 둘, 18대째부터 종류가 다른 셋', () => {
  const n = make();
  n.start();
  const seen = new Set();
  for (let d = 3; d <= 30; d++) {
    dive(n, d);
    assert.equal(n.faults.length, d < 13 ? 1 : d < 18 ? 2 : 3, `${d}대째`);
    assert.equal(new Set(n.faults.map((f) => FAULTS[f].kind)).size, n.faults.length);
    if (d < 13) seen.add(n.faults[0]);
  }
  assert.equal(seen.size, 10);
});
test('못 만난 고장이 먼저 나와서 두 판이면 12대째 안에서 스무 가지를 거의 다 만난다', () => {
  const n = make();
  dive(n, 12);
  n.start();
  dive(n, 12);
  assert.ok(n.found.size >= 19, String(n.found.size));
});
test('과열되면 전부 꺼지고 기록이 남는다. 다시 해도 최고 기록은 그대로다', () => {
  const n = make();
  dive(n, 4);
  n.tick(limitFor(4) + 0.1);
  assert.equal(n.phase, 'crash');
  for (let i = 0; i < 60; i++) n.tick(0.1);
  assert.equal(n.phase, 'result');
  assert.equal(n.reached, 4);
  assert.equal(n.newRecord, true);
  click(n, n.resultButtons[0]);
  assert.equal(n.depth, 2);
  assert.equal(n.best, 4);
  assert.equal(n.newRecord, false);
});
test('끄기는 한 대 뒤로, 2대째에서는 밖으로 나온다', () => {
  const n = only('glitch');
  click(n, n.offButton);
  assert.equal(n.depth, 2);
  boot(n);
  click(n, n.offButton);
  assert.equal(n.active, false);
});
test('블루스크린은 정해진 키로만 풀리고, 그동안 클릭은 안 된다', () => {
  const n = only('blue');
  n.tick(3.1);
  assert.equal(n.blocked, 'blue');
  click(n, n.next);
  assert.equal(n.depth, 3);
  n.key('Space');
  assert.equal(n.blocked, 'blue');
  n.key(n.gate.key);
  assert.equal(n.blocked, null);
});
test('비밀번호는 틀리면 처음부터 다시 친다', () => {
  const n = only('password');
  n.key(n.gate.key);
  n.key('Space');
  assert.equal(n.gate.typed, 0);
  clear(n);
});
test('광고는 5초가 지나야 건너뛸 수 있다', () => {
  const n = only('ad');
  click(n, n.skipButton);
  assert.equal(n.blocked, 'ad');
  clear(n);
});
test('전원 버튼은 모니터가 꺼졌을 때만 듣는다', () => {
  const n = only('power');
  assert.equal(n.power(), false);
  n.tick(2.1);
  assert.equal(n.power(), true);
});
test('가짜 버튼과 가전제품을 누르면 온도가 오른다', () => {
  const n = only('decoy');
  const before = n.time;
  click(n, n.decoys[0]);
  assert.equal(n.depth, 3);
  assert.equal(n.decoys.length, 2);
  assert.ok(n.time >= before + 5);
  const m = only('captcha');
  click(m, m.gate.tiles.find((t) => t.what !== 'computer'));
  assert.ok(m.time >= 4);
  assert.equal(m.blocked, 'captcha');
});
test('도망가는 버튼은 두 번 뛰고 지친다', () => {
  const n = only('flee');
  for (let i = 0; i < 2; i++) { const x = n.next.x; goTo(n, n.next); n.move(1, 0); assert.notEqual(n.next.x, x); }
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
  click(n, n.next);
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
