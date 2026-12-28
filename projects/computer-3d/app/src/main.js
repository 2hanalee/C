import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sim, SCREEN } from './sim.js';
import { drawScreen } from './screen.js';
import { buildScene, mats, PAD, MOUSE } from './scene.js';
import { Journey } from './journey.js';
import { play, sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const HOLD_MS = 450;
const GAIN = 40; // 마우스를 1cm 밀 때 모델 커서가 움직이는 픽셀
const LIFT_HEIGHT = 3;
const PAD_TOP = 0.3;

const stage = $('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.prepend(renderer.domElement);
const el = renderer.domElement;

const sim = new Sim();
const screenCanvas = Object.assign(document.createElement('canvas'), { width: SCREEN.w, height: SCREEN.h });
const g2d = screenCanvas.getContext('2d');
const world = buildScene(screenCanvas, renderer.capabilities.getMaxAnisotropy());
const { scene, keys, keyMats, mouse, body, left, tex } = world;
const journey = new Journey(scene, world);

// ── 시점 ─────────────────────────────────────────────
const camera = new THREE.PerspectiveCamera(32, 1, 1, 600);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FRONT = [V(-30, 0, 17), V(37, 0, 20)];
// 각 시점은 아래 점들이 모두 화면에 들어오도록 거리를 맞춘다
const VIEWS = {
  all: { dir: V(0, 0.88, 1), fit: [...FRONT, V(-37, 30, -20), V(15, 30, -20), V(52, 29, -18), V(20, 29, -30)] },
  keys: { dir: V(0, 1.15, 1), fit: [...FRONT, V(-36, 11, -14), V(14, 11, -14)] },
};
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
    dist *= Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2 / 0.97;
  }
  return { position: cam.position.copy(dir).setLength(dist).add(target), target };
}

function placeCamera(name, instant) {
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

// ── 포인터 ───────────────────────────────────────────
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const glassless = (o) => o.isMesh && o.material !== mats.glass && o !== journey.dot;

function aim(e) {
  const r = el.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  ray.setFromCamera(ndc, camera);
}
function pick(e) {
  aim(e);
  const meshes = [];
  scene.traverseVisible((o) => glassless(o) && meshes.push(o));
  return ray.intersectObjects(meshes, false)[0]?.object ?? null;
}
const grabPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.5);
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
  const hit = pick(e);
  const kind = hit?.userData.kind;
  controls.enabled = !kind || kind === 'screen';
  if (gesture || e.button !== 0) return;
  if (kind === 'screen') gesture = { kind, x: e.clientX, y: e.clientY };
  if (controls.enabled) return;
  el.setPointerCapture(e.pointerId);
  if (kind === 'key') {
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
  if (gesture?.kind === 'mouse-body') return pushMouse(e);
  if (gesture || e.buttons) return;
  hovered = pick(e);
  const kind = hovered?.userData.kind;
  el.style.cursor = { key: 'pointer', 'mouse-left': 'pointer', 'mouse-body': 'grab', inert: 'default' }[kind] ?? 'move';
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
  if (!lifted) sim.moveCursor((x - mouse.position.x) * GAIN, (z - mouse.position.z) * GAIN);
  mouse.position.x = x;
  mouse.position.z = z;
  const edge = Math.abs(x - PAD.x) >= limX - 0.01 || Math.abs(z - PAD.z) >= limZ - 0.01;
  if (edge && !atEdge && !lifted) play.bump();
  atEdge = edge;
}

$('lift').onclick = () => {
  lifted = true;
  sim.stats.lifts++;
  play.lift();
  refresh();
};

// ── 키 입력과 신호 ───────────────────────────────────
let slow = true;

function pressKey(code, mesh) {
  play.key();
  const event = sim.press(code);
  if (!event) play.latch();
  else if (slow) {
    journey.send(mesh.getWorldPosition(new THREE.Vector3()), () => { sim.apply(event); play.arrive(); refresh(); });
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

function refresh() {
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
$('view-all').onclick = () => placeCamera('all');
$('view-keys').onclick = () => placeCamera('keys');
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

const heldKeys = () => new Set([
  gesture?.kind === 'key' && gesture.mesh.userData.code,
  sim.shift && 'ShiftLeft', sim.shift && 'ShiftRight', sim.ctrl && 'ControlLeft', sim.caps && 'CapsLock',
]);

let drawn = '';
function frame(now) {
  if (flight) {
    camera.position.lerp(flight.position, 0.14);
    controls.target.lerp(flight.target, 0.14);
    if (camera.position.distanceTo(flight.position) < 0.05) flight = null;
  }
  controls.update();
  journey.update(now);

  const held = heldKeys();
  for (const [code, mesh] of keys) {
    const isHeld = held.has(code);
    mesh.material = isHeld ? keyMats.held : mesh === hovered ? keyMats.hover : keyMats.idle;
    mesh.position.y += (mesh.userData.restY - (isHeld ? 0.5 : 0) - mesh.position.y) * 0.5;
  }
  const leftDown = locked || gesture?.kind === 'mouse-left';
  left.material = locked ? mats.active : hovered === left ? mats.buttonHover : mats.button;
  left.position.y += (1.1 - (leftDown ? 0.35 : 0) - left.position.y) * 0.5;
  body.material = hovered === body || gesture?.kind === 'mouse-body' ? mats.buttonHover : mats.button;
  mouse.position.y += (PAD_TOP + (lifted ? LIFT_HEIGHT : 0) - mouse.position.y) * 0.25;

  const caretOn = now % 1000 < 550;
  const stamp = `${sim.version}|${caretOn}`;
  if (stamp !== drawn) {
    drawn = stamp;
    drawScreen(g2d, sim, caretOn);
    tex.needsUpdate = true;
  }
  renderer.render(scene, camera);

  $('lift').hidden = !atEdge || lifted || gesture?.kind === 'mouse-body';
  if (!$('lift').hidden) pin($('lift'), mouse.position, 44, -76);
  $('tag').hidden = !journey.label;
  if (journey.label) {
    if ($('tag').textContent !== journey.label) $('tag').textContent = journey.label;
    pin($('tag'), journey.dot.position, 16, -42);
  }
  requestAnimationFrame(frame);
}
refresh();
toast('3D 키보드의 키를 진짜 마우스로 눌러 보세요' + (innerWidth < 1100 ? '. 창을 넓히면 키가 커져요' : ''));
requestAnimationFrame(frame);

/** 자동 시험에서 화면 속 위치를 찾을 때만 쓴다. 조작은 실제 포인터로 한다. */
window.__probe = {
  sim, camera, renderer, mouse, codes: [...keys.keys()],
  isLocked: () => locked,
  settled: () => !flight,
  rect(name) {
    const mesh = keys.get(name) ?? { body, left }[name];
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
