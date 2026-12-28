// 실제 포인터 입력만으로 시제품을 조작하는 시험. 먼저 npm run build.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const page_url = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
const shots = process.argv[2];

const browser = await chromium.launch();
const errors = [];
async function open(context, width = 1280, height = 800) {
  const page = await context.newPage();
  await page.setViewportSize({ width, height });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => /^https?:/.test(r.url()) && errors.push(`외부 요청: ${r.url()}`));
  await page.goto(page_url);
  await page.waitForFunction(() => window.__probe?.renderer.info.render.frame > 1);
  return page;
}
const rect = (page, name) => page.evaluate((n) => __probe.rect(n), name);
const center = async (page, name) => { const r = await rect(page, name); return [r.x + r.w / 2, r.y + r.h / 2]; };
const state = (page) => page.evaluate(() => {
  const { sim, mouse } = __probe;
  return { text: sim.preview.text, cursor: { ...(sim.nest.active ? sim.nest : sim).cursor }, win: { ...sim.win }, done: { ...sim.done }, stats: { ...sim.stats }, shift: sim.shift, mouse: mouse.position.toArray(), locked: __probe.isLocked() };
});
const cam = (page) => page.evaluate(() => __probe.camera.position.toArray().map((n) => +n.toFixed(3)));
const press = async (page, ...codes) => { for (const c of codes) await page.mouse.click(...await center(page, c), { delay: 20 }); };
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });

/** '들기'를 누르고 마우스를 패드 가운데로 옮긴다 */
async function recenter(page) {
  await page.locator('#lift').click();
  const [mx, my] = await center(page, 'body');
  await page.mouse.move(mx, my);
  await page.mouse.down();
  const s = await state(page);
  const pad = [21, 10];
  await page.mouse.move(mx + (pad[0] - s.mouse[0]) * 12, my + (pad[1] - s.mouse[2]) * 9, { steps: 6 });
  await page.mouse.up();
}

/** 모델 커서를 (x, y)로 옮긴다. 패드 끝에 닿으면 사람처럼 '들기'를 누르고 마우스를 옮긴다. */
async function cursorTo(page, x, y) {
  for (let i = 0; i < 80; i++) {
    const { cursor } = await state(page);
    const [dx, dy] = [x - cursor.x, y - cursor.y];
    if (Math.hypot(dx, dy) < 8) return;
    if (await page.locator('#lift').isVisible()) {
      await recenter(page);
      continue;
    }
    const [mx, my] = await center(page, 'body');
    const step = (d, k) => Math.max(-60, Math.min(60, (d / 55) * k));
    await page.mouse.move(mx, my);
    await page.mouse.down();
    await page.mouse.move(mx + step(dx, 13), my + step(dy, 10), { steps: 5 });
    await page.mouse.up();
  }
  throw new Error('커서가 목표에 닿지 못했다');
}
async function holdLeft(page) {
  await page.mouse.move(...await center(page, 'left'));
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

const tests = {
  async '3D 키보드만으로 "안녕 Hello"를 친다'(context) {
    const page = await open(context);
    await press(page, 'KeyD', 'KeyK', 'KeyS', 'KeyS', 'KeyU');
    await shot(page, 'journey');
    await press(page, 'KeyD', 'Space', 'Lang', 'ShiftLeft', 'KeyH', 'KeyE', 'KeyL', 'KeyL', 'KeyO');
    await page.waitForFunction(() => __probe.sim.done.type, null, { timeout: 8000 });
    const s = await state(page);
    assert.equal(s.text, '안녕 Hello');
    assert.equal(s.shift, false);
    assert.equal(s.stats.keys, 14);
    await shot(page, 'typed');
  },
  async '글자는 신호가 모니터에 도착해야 나타나고, 바로 모드에서는 즉시 나타난다'(context) {
    const page = await open(context);
    await press(page, 'KeyD');
    assert.equal((await state(page)).text, '');
    await page.waitForFunction(() => __probe.sim.preview.text === 'ㅇ', null, { timeout: 8000 });
    await page.locator('#fast').click();
    await press(page, 'KeyK');
    assert.equal((await state(page)).text, '아');
  },
  async '3D 마우스만으로 창을 옮기고 버튼을 누른다 (패드 끝 들기 포함)'(context) {
    const page = await open(context);
    await page.locator('#fast').click();
    await press(page, 'KeyD', 'KeyK');
    let { win } = await state(page);
    await cursorTo(page, win.x + 140, win.y + 22);
    await holdLeft(page);
    assert.equal((await state(page)).locked, true);
    await shot(page, 'locked');
    const goal = await page.evaluate(() => __probe.sim.goal);
    await cursorTo(page, goal.x + 140, goal.y + 22);
    await press(page, 'left');
    let s = await state(page);
    assert.equal(s.locked, false);
    assert.equal(s.done.move, true, JSON.stringify(s));
    const b = await page.evaluate(() => __probe.sim.clearButton);
    await cursorTo(page, b.x + b.w / 2, b.y + b.h / 2);
    await press(page, 'left');
    s = await state(page);
    assert.equal(s.text, '');
    assert.equal(s.done.clear, true);
    assert.ok(s.stats.lifts > 0, '들기를 한 번 이상 써야 한다');
    console.log(`   마우스 들기 ${s.stats.lifts}번`);
    await shot(page, 'moved');
  },
  async '컴퓨터 속 컴퓨터에 들어가서 버튼을 누르고, 과열되면 기록이 남는다'(context) {
    const page = await open(context);
    await page.locator('#fast').click();
    const aimAt = async (r) => { await cursorTo(page, r.x + r.w / 2, r.y + r.h / 2); await press(page, 'left'); };
    const nest = (f) => page.evaluate(f);
    const depth = (d) => page.waitForFunction((n) => __probe.sim.nest.depth === n && __probe.sim.nest.phase === 'play', d, { timeout: 8000 });
    // 처음 자리에서 들기 없이 한 번에 밀어도 그림에 닿아야 한다
    const [bx, by] = await center(page, 'body');
    await page.mouse.move(bx, by);
    await page.mouse.down();
    await page.mouse.move(bx + 95, by - 250, { steps: 10 });
    assert.equal(await page.locator('#lift').isVisible(), true);
    assert.match(await page.locator('#toast').textContent(), /들기/);
    await page.mouse.up();
    const [{ cursor }, icon] = [await state(page), await nest(() => __probe.sim.icon)];
    assert.ok(cursor.x > icon.x && cursor.x < icon.x + icon.w && cursor.y > icon.y && cursor.y < icon.y + icon.h, JSON.stringify(cursor));
    await press(page, 'left');
    await depth(2);
    // 곧장 가면 지뢰를 밟고 죽는다
    const to = await nest(() => { const { next: r } = __probe.sim.nest; return [r.x + r.w / 2 - 512, r.y + r.h / 2 - 300]; });
    await depth(2);
    await recenter(page);
    const [px, py] = await center(page, 'body');
    await page.mouse.move(px, py);
    await page.mouse.down();
    await page.mouse.move(px + (to[0] / 55) * 13, py + (to[1] / 55) * 10, { steps: 8 });
    // 죽은 뒤에도 계속 밀어 본다. 살아나자마자 또 죽으면 안 된다.
    await depth(2);
    await page.mouse.move(px, py, { steps: 4 });
    await page.mouse.move(px + (to[0] / 55) * 13, py + (to[1] / 55) * 10, { steps: 8 });
    await page.mouse.up();
    assert.equal(await nest(() => __probe.sim.nest.deaths), 1);
    assert.equal(await nest(() => __probe.sim.nest.cause), 'bomb');
    // 순서가 판마다 바뀌므로 시험할 고장만 고정한다
    await nest(() => { const n = __probe.sim.nest; n.start(); n.trapBag = []; n.stages.clear(); n.deck.splice(0, 3, 'power', 'blue', 'update'); n.traps = []; });
    await depth(2);
    await aimAt(await nest(() => __probe.sim.nest.next));
    await depth(3);
    await page.waitForFunction(() => __probe.sim.nest.blocked === 'power', null, { timeout: 9000 });
    await page.waitForFunction(() => !__probe.music.playing);
    await press(page, 'power'); // 3D 본체의 전원 버튼
    await page.waitForFunction(() => __probe.music.playing && __probe.music.step > 8);
    await page.locator('#music').click();
    await page.waitForFunction(() => !__probe.music.playing);
    await page.locator('#music').click();
    assert.equal(await nest(() => __probe.sim.nest.blocked), null);
    await aimAt(await nest(() => __probe.sim.nest.next));
    await page.waitForFunction(() => __probe.sim.nest.blocked === 'blue', null, { timeout: 9000 });
    await shot(page, 'nest-blue');
    await press(page, await nest(() => __probe.sim.nest.gate.key));
    assert.equal(await nest(() => __probe.sim.nest.blocked), null);
    await nest(() => { __probe.sim.nest.time = __probe.sim.nest.limit; }); // 기다리는 시간만 건너뛴다
    await page.waitForFunction(() => __probe.sim.nest.phase === 'dead', null, { timeout: 9000 });
    await page.locator('#nest-exit').click();
    await page.waitForFunction(() => __probe.sim.nest.phase === 'result', null, { timeout: 9000 });
    assert.match(await page.locator('#depth-best').textContent(), /4대째/);
    assert.equal(await nest(() => __probe.sim.preview.text), '');
    await page.reload();
    await page.waitForFunction(() => window.__probe);
    assert.match(await page.locator('#depth-best').textContent(), /4대째/);
  },
  async '33대째를 넘으면 터지고, 화면을 끌어 뒤돌아보면 컴퓨터가 있다'(context) {
    const page = await open(context);
    await page.locator('#help-open').click();
    await page.locator('#practice').click();
    const nest = (f) => page.evaluate(f);
    const aimAt = async (r) => { await cursorTo(page, r.x + r.w / 2, r.y + r.h / 2); await press(page, 'left'); };
    await page.waitForFunction(() => __probe.sim.nest.phase === 'play');
    await aimAt(await nest(() => __probe.sim.nest.next));
    await page.waitForFunction(() => __probe.around(), null, { timeout: 9000 });
    assert.ok(Math.abs((await nest(() => __probe.around())).yaw - Math.PI) < 0.1);
    await page.waitForTimeout(400);
    // 끌지 않으면 그대로 잔해만 보인다
    assert.equal((await nest(() => __probe.around())).arrived, false);
    await page.mouse.move(1000, 400);
    await page.mouse.down();
    await page.mouse.move(450, 400, { steps: 6 });
    await page.mouse.up();
    await page.waitForFunction(() => !__probe.around(), null, { timeout: 9000 });
    assert.equal(await nest(() => __probe.sim.nest.phase), 'gone');
    await aimAt(await nest(() => __probe.sim.nest.beyondButton));
    await page.waitForFunction(() => __probe.sim.nest.depth === 34);
    assert.equal(await nest(() => __probe.sim.nest.best), 1);
  },
  async '패드 끝에서 들고 옮기는 동안 커서는 움직이지 않는다'(context) {
    const page = await open(context);
    const [x, y] = await center(page, 'body');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 400, y, { steps: 8 });
    await page.mouse.up();
    await page.locator('#lift').waitFor();
    await shot(page, 'edge');
    const before = await state(page);
    await page.locator('#lift').click();
    await page.waitForTimeout(500);
    const [x2, y2] = await center(page, 'body');
    await page.mouse.move(x2, y2);
    await page.mouse.down();
    await page.mouse.move(x2 - 100, y2, { steps: 8 });
    await page.mouse.up();
    const after = await state(page);
    assert.deepEqual(after.cursor, before.cursor);
    assert.ok(after.mouse[0] < before.mouse[0] - 3);
  },
  async '실제 키보드로는 글자가 입력되지 않고 안내가 나온다'(context) {
    const page = await open(context);
    await page.keyboard.type('hello');
    assert.equal((await state(page)).text, '');
    assert.match(await page.locator('#toast').textContent(), /이 컴퓨터의 키보드/);
  },
  async '키와 마우스 위의 드래그는 시점을 돌리지 않고, 빈 곳의 드래그는 돌린다'(context) {
    const page = await open(context);
    const before = await cam(page);
    for (const name of ['KeyG', 'body', 'left']) {
      const [x, y] = await center(page, name);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 60, y - 30, { steps: 5 });
      await page.mouse.up();
    }
    await page.waitForTimeout(300);
    assert.deepEqual(await cam(page), before);
    await page.mouse.move(60, 200);
    await page.mouse.down();
    await page.mouse.move(200, 220, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.notDeepEqual(await cam(page), before);
  },
  async '1280×800 기본 시점에서 모든 키가 24×24px 이상이다'(context) {
    const page = await open(context);
    const codes = await page.evaluate(() => __probe.codes);
    const sizes = [];
    for (const c of codes) { const r = await rect(page, c); sizes.push([c, r.w, r.h]); }
    const small = sizes.filter(([, w, h]) => w < 24 || h < 24);
    console.log(`   가장 낮은 키 ${Math.min(...sizes.map((s) => s[2])).toFixed(1)}px, 가장 좁은 키 ${Math.min(...sizes.map((s) => s[1])).toFixed(1)}px`);
    await shot(page, 'default');
    assert.deepEqual(small, []);
  },
  async '720px 창의 키보드 가까이 보기'(context) {
    const page = await open(context, 720, 800);
    await page.locator('#view-keys').click();
    await page.waitForFunction(() => __probe.settled(), null, { timeout: 15000 });
    const r = await rect(page, 'KeyG');
    console.log(`   G 키 ${r.w.toFixed(0)}×${r.h.toFixed(0)}px`);
    await shot(page, 'narrow');
    await page.locator('#help-open').click();
    await shot(page, 'help');
  },
};

// 시험은 서로 독립적이라 두 개씩 동시에 돌린다. ONLY=단어 로 골라 돌릴 수 있다.
let failed = 0;
const queue = Object.entries(tests).filter(([name]) => name.includes(process.env.ONLY ?? ''));
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let job; (job = queue.shift());) {
    const [name, run] = job;
    const context = await browser.newContext({ deviceScaleFactor: 0.5 }) /* 그래픽카드 없이도 빨리 그리게 */;
    try { await run(context); console.log(`통과  ${name}`); }
    catch (e) { failed++; console.log(`실패  ${name}\n   ${e.stack.split('\n').slice(0, 9).join('\n   ')}`); }
    await context.close(); // 열린 창마다 모델을 그리므로 바로 닫는다
  }
}));
if (errors.length) { failed++; console.log('페이지 오류:', errors); }
else console.log('통과  페이지 오류와 외부 요청 없음');
await browser.close();
process.exit(failed ? 1 : 0);
