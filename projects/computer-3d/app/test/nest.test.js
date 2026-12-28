import test from 'node:test';
import assert from 'node:assert/strict';
import { FAULTS, Nest, limitFor } from '../src/nest.js';

const make = (best) => { let s = 5; return new Nest(best, () => (s = (s * 16807) % 2147483647) / 2147483647); };
const boot = (n) => { n.tick(2); assert.equal(n.phase, 'play'); };
const goTo = (n, r) => Object.assign(n.cursor, { x: r.x + r.w / 2, y: r.y + r.h / 2 });
const click = (n, r) => { goTo(n, r); n.down(); n.up(); };
/** 그 대수까지 규칙대로 들어간다 */
function dive(n, depth) {
  if (!n.active) n.start();
  boot(n);
  while (n.depth < depth) {
    while (n.popups.length) click(n, Nest.popupButton(n.popups.at(-1)));
    click(n, n.next);
    boot(n);
  }
}

test('켜면 2대째부터 시작하고, 켜기를 누를 때마다 한 대씩 들어간다', () => {
  const n = make();
  dive(n, 5);
  assert.equal(n.depth, 5);
  assert.equal(n.best, 5);
});
test('3대째부터 고장이 하나씩, 12대째부터 둘, 16대째부터 셋', () => {
  const n = make();
  n.start();
  assert.deepEqual(n.faults, []);
  const seen = new Set();
  for (let d = 3; d <= 18; d++) {
    dive(n, d);
    const want = d < 12 ? 1 : d < 16 ? 2 : 3;
    assert.equal(new Set(n.faults).size, want, `${d}대째`);
    if (d < 12) seen.add(n.faults[0]);
  }
  assert.equal(seen.size, Object.keys(FAULTS).length);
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
  const n = make();
  dive(n, 3);
  click(n, n.offButton);
  assert.equal(n.depth, 2);
  boot(n);
  click(n, n.offButton);
  assert.equal(n.active, false);
});
test('블루스크린은 정해진 키로만 풀리고, 그동안 클릭은 안 된다', () => {
  const n = make();
  dive(n, 4);
  n.tick(3.1);
  assert.equal(n.blue, 'on');
  click(n, n.next);
  assert.equal(n.depth, 4);
  n.key('Space');
  assert.equal(n.blue, 'on');
  n.key(n.blueKey);
  assert.equal(n.blue, 'fixed');
  click(n, n.next);
  assert.equal(n.depth, 5);
});
test('도망가는 버튼은 두 번 뛰고 지친다', () => {
  const n = make();
  dive(n, 5);
  for (let i = 0; i < 2; i++) { const x = n.next.x; goTo(n, n.next); n.move(1, 0); assert.notEqual(n.next.x, x); }
  goTo(n, n.next);
  n.move(1, 0);
  n.down(); n.up();
  assert.equal(n.depth, 6);
});
test('오류창이 버튼을 가린다', () => {
  const n = make();
  dive(n, 6);
  click(n, n.next);
  assert.equal(n.depth, 6);
  assert.ok(n.popups.length > 0);
});
test('거꾸로 가는 커서와 늦는 커서', () => {
  const n = make();
  dive(n, 7);
  n.move(50, 0);
  assert.equal(n.cursor.x, 462);
  dive(n, 9);
  const { x } = n.cursor;
  n.move(50, 0);
  assert.equal(n.cursor.x, x);
  n.tick(0.6);
  assert.equal(n.cursor.x, x + 50);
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
