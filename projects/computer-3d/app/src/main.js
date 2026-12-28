import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sim, SCREEN } from './sim.js';
import { FAULTS, FAULT_COUNT } from './nest.js';
import { nestStamp } from './nestScreen.js';
import { drawScreen } from './screen.js';
import { buildScene, PAD, MOUSE } from './scene.js';
import fontUrl from './assets/pretendard.woff2?inline';
import { Journey } from './journey.js';
import { Wreck } from './wreck.js';
import { play, sound } from './sound.js';
import { music, startMusic } from './music.js';

const $ = (id) => document.getElementById(id);
const HOLD_MS = 450;
const GAIN = 55; // 마우스를 1cm 밀 때 모델 커서가 움직이는 픽셀
const LIFT_HEIGHT = 3;
const PAD_TOP = 0.3;

const stage = $('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.prepend(renderer.domElement);
const el = renderer.domElement;

const sim = new Sim();
const screenCanvas = Object.assign(document.createElement('canvas'), { width: SCREEN.w * 1.5, height: SCREEN.h * 1.5 });
const g2d = screenCanvas.getContext('2d');
g2d.scale(1.5, 1.5);
const font = new FontFace('Pretendard', `url(${fontUrl})`);
const [world] = await Promise.all([buildScene(renderer, screenCanvas), font.load().then((f) => document.fonts.add(f), () => {})]);
const { scene, keys, mouse, tex, shell, named, leds } = world;
$('loading').remove();
const journey = new Journey(scene, world);

// ── 시점 ─────────────────────────────────────────────
const camera = new THREE.PerspectiveCamera(27, 1, 1, 600);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
world.named.tower.updateWorldMatrix(true, false);
const TOWER = [-9.5, 9.5].flatMap((x) => [-19, 18].flatMap((y) => [0, 37].map((z) => world.named.tower.localToWorld(V(x, z, -y)))));
const FRONT = [V(-30, 0, 19), V(35, 0, 20)];
// 각 시점은 아래 점들이 모두 화면에 들어오도록 거리를 맞춘다
const VIEWS = {
  all: { dir: V(0, 1.12, 1), fit: [...FRONT, V(-37, 38, -17), V(15, 38, -17), ...TOWER] },
  keys: { dir: V(0, 1.15, 1), fit: [...FRONT, V(-36, 14, -12), V(14, 14, -12)] },
};
let around = null; // 터진 뒤 제자리에서 둘러보는 상태 {base, yaw, goal, wreck, front}
let view = 'all';
let flight = null;

// 아래 포인터 처리기가 OrbitControls보다 먼저 실행되어야 키 위의 드래그가 시점을 돌리지 않는다.
el.addEventListener('pointerdown', onDown);
const controls = new OrbitControls(camera, el);
Object.assign(controls, { enablePan: false, enableDamping: true, minDistance: 35, maxDistance: 260, minPolarAngle: 0.15, maxPolarAngle: 1.5, minAzimuthAngle: -1.7, maxAzimuthAngle: 1.7 });
controls.addEventListener('start', () => { flight = null; view = null; });

function fitView({ dir, fit }) {
  const cam = camera.clone();
  const target = V(5, 6, 0);
  let dist = 100;
  for (let i = 0; i < 12; i++) {
    cam.position.copy(dir).setLength(dist).add(target);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    const box = new THREE.Box3().setFromPoints(fit.map((p) => p.clone().project(cam)));
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist;
    const [cx, cy] = [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2];
    target.add(V(cx * half * cam.aspect, cy * half, 0).applyQuaternion(cam.quaternion));
    dist *= Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2 / 0.985;
  }
  return { position: cam.position.copy(dir).setLength(dist).add(target), target };
}

function placeCamera(name, instant) {
  if (around) { around.base = fitView(VIEWS.all); placeWreck(); if (!instant) around.goal = home(around.goal); return; }
  view = name;
  const { position, target } = fitView(VIEWS[name]);
  if (instant || reducedMotion) {
    camera.position.copy(position);
    controls.target.copy(target);
    flight = null;
  } else flight = { position, target };
}

new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = stage;
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (view) placeCamera(view, true);
}).observe(stage);

// ── 터진 뒤 뒤돌아보기 ───────────────────────────────
// 터지는 순간 카메라를 등 돌리게 하고 그 앞에 잔해를 놓는다. 그래서 진짜 컴퓨터는 처음부터 등 뒤에 있다.
const FOUND_WITHIN = 0.45;
/** 가장 가까운 '진짜 컴퓨터를 보는 각도' */
const home = (yaw) => Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI;
const sunRest = { from: world.sun.position.clone(), to: world.sun.target.position.clone() };

function placeWreck() {
  const { x, z } = around.base.position;
  around.wreck.group.position.set(2 * x, 0, 2 * z);
  around.wreck.group.rotation.y = Math.PI;
}
/** 조명은 하나라서 지금 보는 쪽으로 옮긴다. 옆을 볼 때 바꾸므로 티가 나지 않는다. */
function lightSide(wreckSide) {
  if (around) around.front = wreckSide;
  for (const [v, rest] of [[world.sun.position, sunRest.from], [world.sun.target.position, sunRest.to]]) {
    v.copy(rest);
    if (wreckSide) v.set(2 * around.base.position.x - rest.x, rest.y, 2 * around.base.position.z - rest.z);
  }
  scene.environmentRotation.y = wreckSide ? Math.PI : 0;
  renderer.shadowMap.needsUpdate = true;
}
function explode() {
  placeCamera('all', true);
  const base = fitView(VIEWS.all);
  around = { base, yaw: Math.PI, goal: Math.PI, since: 0, nextHint: 3.2, wreck: new Wreck(world, base.position) };
  controls.enabled = false;
  scene.add(around.wreck.group);
  placeWreck();
  lightSide(true);
  $('flash').hidden = false;
}
function leaveWreck() {
  around.wreck.dispose();
  around = null;
  lightSide(false);
  $('flash').hidden = true;
  controls.enabled = true;
  placeCamera('all', true);
}
$('flash').onanimationend = () => { $('flash').hidden = true; };

/** 둘러보는 동안 카메라를 돌린다. 아직 움직이는 것이 있으면 true */
function lookAround(dt, pull) {
  if (nest.phase !== 'gone') { leaveWreck(); return true; }
  const a = around;
  a.since += dt;
  const goal = a.arrived ? home(a.goal) : a.goal;
  a.yaw += (goal - a.yaw) * (reducedMotion && a.arrived ? 1 : pull);
  const off = Math.abs(a.yaw - home(a.yaw));
  if (!a.arrived && off < FOUND_WITHIN) { a.arrived = true; a.goal = a.yaw; gesture = null; play.done(); }
  if (a.arrived && off < 0.002) {
    leaveWreck();
    return true;
  }
  if (a.arrived) $('toast').hidden = true;
  else if (a.since > a.nextHint) {
    a.nextHint += 9;
    toast('컴퓨터가 터져 버렸어요. 화면을 옆으로 끌어서 뒤를 돌아보세요');
  }
  if ((off > Math.PI / 2) !== a.front) lightSide(!a.front);
  const { position, target } = a.base;
  camera.position.copy(position);
  camera.lookAt(target);
  camera.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a.yaw));
  camera.updateMatrixWorld();
  const state = a.wreck.update(dt);
  if (state === 'flying') renderer.shadowMap.needsUpdate = a.front;
  return Boolean(state);
}

// ── 포인터 ───────────────────────────────────────────
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function aim(e) {
  const r = el.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  ray.setFromCamera(ndc, camera);
}
// 누를 수 있는 것과 그 앞을 가릴 수 있는 겉면만 검사한다. 본체 속 부품까지 보면 느리다.
const pickable = [];
scene.traverse((o) => o.isMesh && (o.userData.kind || /^(tower|monitor)_/.test(o.userData.owner)) && pickable.push(o));
function pick(e) {
  aim(e);
  return ray.intersectObjects(pickable, false)[0]?.object ?? null;
}
const grabPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -3);
const onDesk = (e) => { aim(e); return ray.ray.intersectPlane(grabPlane, new THREE.Vector3()); };

let gesture = null; // 지금 누르고 있는 것
let hovered = null;
let locked = false; // 왼쪽 버튼이 고정된 상태
let lifted = false; // '들기'를 눌러 마우스가 떠 있는 상태
let atEdge = false;

function lock() {
  locked = true;
  play.latch();
}

function onDown(e) {
  if (around) {
    if (e.button !== 0 || gesture || around.arrived) return;
    el.setPointerCapture(e.pointerId);
    gesture = { kind: 'turn', x: e.clientX };
    return;
  }
  const hit = pick(e);
  const kind = hit?.userData.kind;
  controls.enabled = !kind || kind === 'screen';
  if (gesture || e.button !== 0) return;
  if (kind === 'screen') gesture = { kind, x: e.clientX, y: e.clientY };
  if (controls.enabled) return;
  el.setPointerCapture(e.pointerId);
  if (kind === 'power') {
    play.latch();
    if (!nest.power()) toast(nest.active ? '지금은 멀쩡해요. 끄면 안쪽 컴퓨터들이 울어요' : '이미 켜져 있어요. 끄지 말아 주세요');
  } else if (kind === 'key') {
    gesture = { kind, mesh: hit };
    pressKey(hit.userData.code, hit);
  } else if (kind === 'mouse-body') {
    const p = onDesk(e);
    if (!p) return;
    gesture = { kind, dx: mouse.position.x - p.x, dz: mouse.position.z - p.z };
  } else if (kind === 'mouse-left') {
    play.key();
    gesture = { kind, unlocking: locked, since: e.timeStamp };
    if (!locked) {
      sim.buttonDown();
      gesture.timer = setTimeout(lock, HOLD_MS);
    }
  }
}

el.addEventListener('pointermove', (e) => {
  if (around) {
    el.style.cursor = 'grab';
    if (gesture?.kind !== 'turn') return;
    around.goal += (e.clientX - gesture.x) * 0.0055;
    gesture.x = e.clientX;
    return;
  }
  if (gesture?.kind === 'mouse-body') return pushMouse(e);
  if (gesture || e.buttons) return;
  hovered = pick(e);
  const kind = hovered?.userData.kind;
  el.style.cursor = { key: 'pointer', power: 'pointer', 'mouse-left': 'pointer', 'mouse-body': 'grab', inert: 'default' }[kind] ?? 'move';
});
el.addEventListener('pointerleave', () => { hovered = null; });

function release(e) {
  const g = gesture;
  gesture = null;
  if (g?.kind === 'mouse-body') {
    if (lifted) { lifted = false; play.drop(); }
  } else if (g?.kind === 'mouse-left') {
    clearTimeout(g.timer);
    // 화면이 버벅여 타이머가 늦어도 실제로 누른 시간으로 판단한다
    if (!g.unlocking && !locked && e.timeStamp - g.since >= HOLD_MS) lock();
    if (g.unlocking || !locked) {
      locked = false;
      sim.buttonUp();
    }
  } else if (g?.kind === 'screen' && e.type === 'pointerup' && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) {
    hint('screen', '모니터는 눌러도 소용없어요. 3D 마우스로 눌러 주세요');
  }
  refresh();
}
el.addEventListener('pointerup', release);
el.addEventListener('pointercancel', release);

function pushMouse(e) {
  const p = onDesk(e);
  if (!p) return;
  const limX = (PAD.w - MOUSE.w) / 2;
  const limZ = (PAD.d - MOUSE.d) / 2;
  const x = THREE.MathUtils.clamp(p.x + gesture.dx, PAD.x - limX, PAD.x + limX);
  const z = THREE.MathUtils.clamp(p.z + gesture.dz, PAD.z - limZ, PAD.z + limZ);
  const [dx, dz] = [x - mouse.position.x, z - mouse.position.z];
  mouse.position.x = x;
  mouse.position.z = z;
  if (!lifted) sim.moveCursor(dx * GAIN, dz * GAIN);
  const edge = Math.abs(x - PAD.x) >= limX - 0.01 || Math.abs(z - PAD.z) >= limZ - 0.01;
  if (edge && !atEdge && !lifted) {
    play.bump();
    if (!sim.stats.lifts) toast('패드 끝이에요. 손을 떼고 파란 ‘들기’를 누른 뒤 마우스를 가운데로 옮기면 더 갈 수 있어요');
  }
  atEdge = edge;
}

$('lift').onclick = () => {
  lifted = true;
  sim.stats.lifts++;
  play.lift();
  refresh();
};

// ── 키 입력과 신호 ───────────────────────────────────
let shadowSpot = '';
let slow = true;
let seeInside = false; // '속 보기'를 켠 상태
let keepOpenUntil = 0; // 연달아 칠 때 본체가 깜빡이지 않게 잠시 열어 둔다

function pressKey(code, mesh) {
  play.key();
  const event = sim.press(code);
  if (!event) play.latch();
  else if (slow) {
    journey.send(mesh.getWorldPosition(new THREE.Vector3()), () => { sim.apply(event); play.arrive(); keepOpenUntil = performance.now() + 1800; refresh(); });
  } else sim.apply(event);
  refresh();
}

window.addEventListener('keydown', (e) => {
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.key === ' ' && e.target.closest?.('button')))
    hint('keyboard', '이 컴퓨터의 키보드를 눌러 주세요');
});

// ── 화면 밖 UI ───────────────────────────────────────
const shown = new Set();
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3500);
}
function hint(id, text) {
  if (shown.has(id)) return;
  shown.add(id);
  toast(text);
}

// ── 컴퓨터 속 컴퓨터 ─────────────────────────────────
const { nest } = sim;
const RECORD = 'computer-in-computer-best';
const FOUND = 'computer-in-computer-faults';
try {
  const saved = JSON.parse(localStorage.getItem(FOUND) ?? '[]');
  nest.found = new Set(saved.filter((f) => Object.hasOwn(FAULTS, f)));
} catch { /* 처음부터 모은다 */ }
try { nest.best = Math.max(1, Math.trunc(Number(localStorage.getItem(RECORD))) || 1); } catch { /* 저장을 막은 브라우저에서는 이번 방문만 기록한다 */ }
nest.onEvent = (name) => {
  ({ fixed: play.done, off: play.drop }[name] ?? play[name])();
  if (name === 'fuse') $('toast').hidden = true; // 화면의 경고를 가리지 않게
  if (name === 'dead' && gesture?.kind === 'mouse-body') gesture = null; // 밀던 손을 놓게 해서 살아나자마자 또 죽지 않게 한다
  if (name === 'explode') explode();
  if (name === 'boot') {
    if (!nest.practice) try { localStorage.setItem(FOUND, JSON.stringify([...nest.found])); } catch { /* 위와 같다 */ }
    if (nest.newRecord) try { localStorage.setItem(RECORD, nest.best); } catch { /* 위와 같다 */ }
    hint('nest', '흰 ‘컴퓨터 켜기’ 버튼을 누르면 더 깊이 들어가요. 아마 바로 죽을 거예요. 외워서 다시 하세요!');
  }
  refresh();
};
$('practice').onclick = () => { toggleHelp(false); nest.start(true); refresh(); };
$('nest-exit').onclick = () => { nest.quit(); refresh(); };

function refresh() {
  $('depth').hidden = !nest.active && nest.best < 2;
  $('depth-now').hidden = $('nest-exit').hidden = !nest.active;
  $('depth-best').hidden = nest.phase === 'gone';
  $('depth-now').textContent = nest.phase === 'gone' ? '지금 몇 대째?' : `지금 ${nest.phase === 'result' ? nest.reached : nest.depth}대째 · ${nest.deaths}번 죽음`;
  $('depth-best').textContent = `컴퓨터 속 컴퓨터 최고 ${nest.best}대째 · 만난 고장 ${nest.found.size}/${FAULT_COUNT}`;
  for (const [name, done] of Object.entries(sim.done)) {
    const li = $(`task-${name}`);
    if (done && !li.classList.contains('done')) {
      li.classList.add('done');
      play.done();
      if (Object.values(sim.done).every(Boolean)) toast(`다 했어요! 키 ${sim.stats.keys}번, 마우스 들기 ${sim.stats.lifts}번`);
    }
  }
  $('stats').textContent = `누른 키 ${sim.stats.keys}번 · 마우스 들기 ${sim.stats.lifts}번`;
}

function setSpeed(isSlow) {
  slow = isSlow;
  if (!slow) journey.finish();
  $('slow').setAttribute('aria-pressed', slow);
  $('fast').setAttribute('aria-pressed', !slow);
}
$('slow').onclick = () => setSpeed(true);
$('fast').onclick = () => setSpeed(false);
$('inside').onclick = () => {
  seeInside = !seeInside;
  $('inside').setAttribute('aria-pressed', seeInside);
};
$('view-all').onclick = () => placeCamera('all');
$('view-keys').onclick = () => placeCamera('keys');
startMusic(nest);
$('music').onclick = () => {
  music.on = !music.on;
  $('music').setAttribute('aria-pressed', !music.on);
};
$('mute').onclick = () => {
  sound.muted = !sound.muted;
  $('mute').setAttribute('aria-pressed', sound.muted);
};
function toggleHelp(open) {
  $('help').hidden = !open;
  $('help-open').setAttribute('aria-expanded', open);
  if (open) $('help-close').focus();
  else $('help-open').focus();
}
$('help-open').onclick = () => toggleHelp($('help').hidden);
$('help-close').onclick = () => toggleHelp(false);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('help').hidden) toggleHelp(false); });

// ── 매 프레임 ────────────────────────────────────────
const tmp = new THREE.Vector3();
function project(v) {
  tmp.copy(v).project(camera);
  return { x: ((tmp.x + 1) / 2) * stage.clientWidth, y: ((1 - tmp.y) / 2) * stage.clientHeight };
}
function pin(node, at, dx, dy) {
  const p = project(at);
  const x = THREE.MathUtils.clamp(p.x + dx, 8, stage.clientWidth - node.offsetWidth - 8);
  const y = THREE.MathUtils.clamp(p.y + dy, 8, stage.clientHeight - node.offsetHeight - 8);
  node.style.transform = `translate(${x}px,${y}px)`;
}

// 마우스를 올리거나 눌렀을 때의 모습
const looks = (base, states) => Object.fromEntries([['idle', base], ...Object.entries(states).map(([k, [color, power]]) => {
  const m = base.clone();
  m.emissive.set(color);
  m.emissiveIntensity = power;
  return [k, m];
})]);
const shellMesh = (name) => {
  let found;
  named[name].traverse((o) => { if (o.isMesh && o.material.name === 'mouse_shell') found = o; });
  return found;
};
const keyLook = looks(keys.get('KeyA').material, { hover: ['#2f6fed', 0.35], held: ['#2f6fed', 0.95] });
const leftButton = shellMesh('mouse_left');
const bodyShell = shellMesh('mouse_body');
const leftRest = leftButton.position.y;
const mouseLook = looks(leftButton.material, { hover: ['#2f6fed', 0.3], locked: ['#2f6fed', 1.1] });
const led = (obj, on) => obj.traverse((o) => { if (o.isMesh) o.material.emissiveIntensity = on ? 1.8 : 0.05; });

// 본체 전원 불빛이 온도를 따라 파랑에서 빨강으로 바뀐다
let glowing = 0;
const [COOL, HOT] = [new THREE.Color('#59d5ff'), new THREE.Color('#ff2a12')];
function powerGlow(heat) {
  glowing = heat;
  named.led_tower.traverse((o) => { if (o.isMesh) o.material.emissive.lerpColors(COOL, HOT, heat); });
}

const heldKeys = () => new Set([
  gesture?.kind === 'key' && gesture.mesh.userData.code,
  sim.shift && 'ShiftLeft', sim.shift && 'ShiftRight', sim.ctrl && 'ControlLeft', sim.caps && 'CapsLock',
]);

let drawn = '';
let lastPose = '';
let before = 0;
function frame(now) {
  // 느린 기기에서도 같은 시간에 끝나도록 지난 시간으로 움직임을 정한다
  const dt = Math.min(0.25, (now - before) / 1000);
  before = now;
  nest.tick(dt);
  const pull = (rate) => 1 - Math.exp(-dt * rate);
  if (flight) {
    camera.position.lerp(flight.position, pull(9));
    controls.target.lerp(flight.target, pull(9));
    if (camera.position.distanceTo(flight.position) < 0.05) flight = null;
  }
  const turning = around && lookAround(dt, pull(14));
  if (!around) controls.update();
  journey.update(now);

  shell.target = seeInside || journey.label || now < keepOpenUntil ? 1 : 0;
  const changed = shell.update(pull(9));

  const held = heldKeys();
  let moving = Boolean(journey.label) || changed || turning;
  const ease = (obj, y, k) => {
    const d = y - obj.position.y;
    if (!d) return;
    moving = true;
    obj.position.y = Math.abs(d) < 0.002 ? y : obj.position.y + d * pull(k);
  };
  for (const [code, mesh] of keys) {
    const isHeld = held.has(code);
    mesh.material = isHeld ? keyLook.held : mesh === hovered ? keyLook.hover : keyLook.idle;
    ease(mesh, mesh.userData.restY - (isHeld ? 0.3 : 0), 40);
  }
  const leftDown = locked || gesture?.kind === 'mouse-left';
  const over = hovered?.userData.kind;
  leftButton.material = locked ? mouseLook.locked : over === 'mouse-left' ? mouseLook.hover : mouseLook.idle;
  ease(leftButton, leftRest - (leftDown ? 0.1 : 0), 40);
  bodyShell.material = over === 'mouse-body' || gesture?.kind === 'mouse-body' ? mouseLook.hover : mouseLook.idle;
  led(leds.caps, sim.caps);
  led(leds.lang, sim.lang === 'ko');
  // 그림자는 무언가 움직일 때만 다시 그린다
  const spot = `${mouse.position.x},${mouse.position.z},${mouse.position.y.toFixed(2)}`;
  if (spot !== shadowSpot) world.bendCable();
  if (changed || spot !== shadowSpot) renderer.shadowMap.needsUpdate = true;
  shadowSpot = spot;
  ease(mouse, PAD_TOP + (lifted ? LIFT_HEIGHT : 0), 17);

  const caretOn = now % 1000 < 550;
  const stamp = nest.active ? nestStamp(nest, now) : `${sim.version}|${nest.version}|${caretOn}`;
  if (nest.heat !== glowing) powerGlow(nest.heat);
  if (stamp !== drawn) {
    drawn = stamp;
    drawScreen(g2d, sim, caretOn, now);
    tex.needsUpdate = true;
  }
  // 달라진 것이 있을 때만 그린다. 가만히 두면 커서가 깜빡일 때만 다시 그린다.
  const pose = [...camera.matrixWorld.elements, ...camera.projectionMatrix.elements.slice(0, 1), el.width, el.height].map((n) => n.toFixed(4)).join() + [stamp, spot, hovered?.id, gesture?.kind, locked, ...held].join();
  if (moving || pose !== lastPose) renderer.render(scene, camera);
  lastPose = pose;

  // 터지기 직전에는 화면 전체가 떨린다
  stage.style.translate = nest.phase === 'fuse' && !reducedMotion ? `${Math.sin(now / 17) * nest.time * 2.5}px ${Math.cos(now / 23) * nest.time * 2}px` : '';
  $('lift').hidden = !atEdge || lifted || Boolean(around); // 미는 중에도 보여야 다음에 할 일을 안다
  $('lift').style.pointerEvents = gesture ? 'none' : '';
  if (!$('lift').hidden) pin($('lift'), mouse.position, 50, -84);
  $('tag').hidden = !journey.label;
  if (journey.label) {
    if ($('tag').textContent !== journey.label) $('tag').textContent = journey.label;
    pin($('tag'), journey.dot.position, 16, -42);
  }
  requestAnimationFrame(frame);
}
refresh();
const onPhone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600;
$('phone').hidden = !onPhone;
$('phone-close').onclick = () => { $('phone').hidden = true; };
if (!onPhone) {
  toast('3D 키보드의 키를 진짜 마우스로 눌러 보세요' + (innerWidth < 1100 ? '. 창을 넓히면 키가 커져요' : ''));
  setTimeout(() => { if (!nest.active && nest.best < 2) hint('game', '게임은 모니터 오른쪽 위 ‘컴퓨터 속 컴퓨터’예요. 3D 마우스로 눌러 보세요'); }, 12000);
}
requestAnimationFrame(frame);

/** 자동 시험에서 화면 속 위치를 찾을 때만 쓴다. 조작은 실제 포인터로 한다. */
window.__probe = {
  sim, music, camera, renderer, mouse, shell, screenCanvas, codes: [...keys.keys()],
  isLocked: () => locked,
  around: () => around && { yaw: around.yaw, arrived: Boolean(around.arrived) },
  settled: () => !flight,
  rect(name) {
    const mesh = keys.get(name) ?? { body: bodyShell, left: leftButton, power: world.power }[name];
    mesh.updateWorldMatrix(true, false);
    const { min, max } = (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
    const pts = [min.x, max.x].flatMap((x) => [min.z, max.z].map((z) => project(new THREE.Vector3(x, max.y, z).applyMatrix4(mesh.matrixWorld))));
    const o = stage.getBoundingClientRect();
    const xs = pts.map((p) => p.x + o.left);
    const ys = pts.map((p) => p.y + o.top);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  },
};
