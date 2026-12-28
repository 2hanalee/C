// 상자 모양 모델. 단위는 cm이고 부품 크기는 SOURCES.md의 실제 치수를 따른다.
import * as THREE from 'three';
import { ROWS, UNITS_WIDE } from './layout.js';
import { SCREEN } from './sim.js';

const PITCH = 1.905 * 1.3; // 실제 키 간격의 1.3배
export const KB = { x: -11, z: 9, tilt: 0.25, w: UNITS_WIDE * PITCH, d: ROWS.length * PITCH, top: 1.5 };
export const PAD = { x: 22.5, z: 9.5, w: 27, d: 20 };
export const MOUSE = { w: 7, d: 11.5 };
const LABEL_FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';

const flat = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
export const mats = {
  desk: flat('#c9c5bd'),
  body: flat('#8f8b84'),
  dark: flat('#4a4743'),
  pad: flat('#6d6963'),
  part: flat('#a5a19a'),
  active: flat('#2338d6'),
  button: flat('#f4f2ee'),
  buttonHover: flat('#c5ccff'),
  edge: new THREE.LineBasicMaterial({ color: '#3a3733' }),
  glass: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false }),
};

function box(w, h, d, mat, x, y, z, edges = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  if (edges) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), mats.edge));
  return mesh;
}

/** 모든 키의 글자를 그림 한 장에 모은다. */
function keyAtlas(maxAnisotropy) {
  const cell = 144;
  const canvas = document.createElement('canvas');
  canvas.width = UNITS_WIDE * cell;
  canvas.height = ROWS.length * cell;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#1b1a18';
  ROWS.forEach((row, r) => {
    let u = 0;
    for (const k of row) {
      const x = u * cell;
      const y = r * cell;
      const text = (str, size, dx, dy, align = 'center') => {
        g.font = `700 ${size}px ${LABEL_FONT}`;
        g.textAlign = align;
        g.textBaseline = 'middle';
        g.fillText(str, x + dx, y + dy);
      };
      const w = k.w * cell;
      if (k.label !== undefined) text(k.label, k.label.length > 1 ? 44 : 64, w / 2, cell / 2);
      else if (k.ko) {
        text(k.shift, 58, 42, 46);
        text(k.ko, 66, cell - 46, cell - 44);
        if (k.koShift !== k.ko) text(k.koShift, 36, cell - 34, 38);
      } else {
        text(k.shift, 48, w / 2, 40);
        text(k.en, 60, w / 2, cell - 44);
      }
      u += k.w;
    }
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildKeyboard(scene, maxAnisotropy) {
  const board = new THREE.Group();
  board.position.set(KB.x, (KB.d / 2 + 0.8) * Math.sin(KB.tilt), KB.z);
  board.rotation.x = KB.tilt;
  scene.add(board);
  const base = box(KB.w + 1.6, KB.top, KB.d + 1.6, mats.dark, 0, KB.top / 2, 0);
  base.userData.kind = 'inert';
  board.add(base);

  const map = keyAtlas(maxAnisotropy);
  const keyMats = {
    idle: flat('#ffffff', { map }),
    hover: flat('#c5ccff', { map }),
    held: flat('#8c9bff', { map }),
  };
  const keys = new Map();
  ROWS.forEach((row, r) => {
    let u = 0;
    for (const k of row) {
      const geo = new THREE.BoxGeometry(k.w * PITCH - 0.24, 1, PITCH - 0.24);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const top = i >= 8 && i < 12;
        const s = top ? 0.03 + uv.getX(i) * (k.w - 0.06) : 0.01;
        const t = top ? 0.03 + (1 - uv.getY(i)) * 0.94 : 0.01;
        uv.setXY(i, (u + s) / UNITS_WIDE, 1 - (r + t) / ROWS.length);
      }
      const mesh = new THREE.Mesh(geo, keyMats.idle);
      const y = KB.top + 0.6;
      mesh.position.set(-KB.w / 2 + (u + k.w / 2) * PITCH, y, -KB.d / 2 + (r + 0.5) * PITCH);
      mesh.userData = { kind: 'key', code: k.code, restY: y };
      board.add(mesh);
      keys.set(k.code, mesh);
      u += k.w;
    }
  });
  return { keys, keyMats };
}

function buildMouse(scene) {
  const pad = box(PAD.w, 0.3, PAD.d, mats.pad, PAD.x, 0.15, PAD.z);
  pad.userData.kind = 'inert';
  scene.add(pad);

  const mouse = new THREE.Group();
  const { w, d } = MOUSE;
  const body = box(w, 2.8, d * 0.55, mats.button.clone(), 0, 1.4, d * 0.225);
  const left = box(w / 2 - 0.45, 2.2, d * 0.42, mats.button, -w / 4 - 0.2, 1.1, -d * 0.28);
  const right = box(w / 2 - 0.45, 2.2, d * 0.42, mats.button, w / 4 + 0.2, 1.1, -d * 0.28);
  body.userData.kind = 'mouse-body';
  left.userData.kind = 'mouse-left';
  right.userData.kind = 'inert';
  const wheel = box(0.7, 2.7, 2.2, mats.dark, 0, 1.35, -d * 0.28, false);
  wheel.userData.kind = 'inert';
  mouse.add(body, left, right, wheel);
  mouse.position.set(PAD.x, 0.3, PAD.z);
  scene.add(mouse);
  return { mouse, body, left };
}

function buildMonitor(scene, screenCanvas, maxAnisotropy) {
  const w = 48;
  const h = (w * SCREEN.h) / SCREEN.w;
  const group = new THREE.Group();
  group.position.set(-11, 0, -13);
  group.add(box(5, 10, 2, mats.body, 0, 5, -5));
  group.add(box(22, 1, 12, mats.body, 0, 0.5, -4));
  const panel = new THREE.Group();
  panel.position.y = 4;
  panel.rotation.x = -0.24;
  group.add(panel);
  panel.add(box(w + 2, h + 2, 2.4, mats.body, 0, h / 2, -1.3));
  const tex = new THREE.CanvasTexture(screenCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(0, h / 2, 0);
  screen.userData.kind = 'screen';
  panel.add(screen);
  scene.add(group);
  group.updateMatrixWorld(true);
  return { screen, tex };
}

const SHELF = -14; // 본체는 책상보다 낮은 선반에 놓인다

/** 안이 보이는 본체. 옆면이 앞을 향한다. */
function buildCase(scene) {
  const [L, H, D] = [36, 43, 20];
  const g = new THREE.Group();
  g.position.set(36, SHELF, -21);
  g.rotation.y = -0.3;
  const shell = box(L, H, D, mats.glass, 0, H / 2, 0);
  g.add(shell);

  const z = -D / 2 + 1;
  const parts = {
    board: box(24.4, 30.5, 0.4, mats.pad, -5, 27, z),
    cpu: box(4, 4, 0.6, mats.part, -8, 34, z + 0.6),
    cooler: box(9, 9, 5, mats.glass, -8, 34, z + 3.6),
    memory: box(0.8, 13.3, 3.1, mats.part, 0.5, 34, z + 1.8),
    memory2: box(0.8, 13.3, 3.1, mats.part, 2.6, 34, z + 1.8),
    storage: box(8, 2.2, 0.4, mats.part, -7, 25.8, z + 0.5),
    gpu: box(26, 4, 11.5, mats.part, -5, 20.5, z + 6),
    psu: box(14, 8.6, 15, mats.part, -12, 5, 0),
    usb: box(1.6, 3, 1.6, mats.part, -17.8, 38, z + 1),
  };
  g.add(...Object.values(parts));
  scene.add(g);
  g.updateMatrixWorld(true);
  return { parts, at: (name, dz = 0) => parts[name].localToWorld(new THREE.Vector3(0, 0, dz)) };
}

export function buildScene(screenCanvas, maxAnisotropy) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d8d4cc');
  scene.add(new THREE.HemisphereLight('#ffffff', '#aaa49a', 2.1));
  const sun = new THREE.DirectionalLight('#ffffff', 1.7);
  sun.position.set(-30, 60, 40);
  scene.add(sun);
  scene.add(box(82, 2, 30, mats.desk, 6, -1, 8));
  scene.add(box(50, 2, 20, mats.desk, -10, -1, -17));
  scene.add(box(44, 2, 28, mats.desk, 37, SHELF - 1, -21));

  return {
    scene,
    ...buildKeyboard(scene, maxAnisotropy),
    ...buildMouse(scene),
    ...buildMonitor(scene, screenCanvas, maxAnisotropy),
    pc: buildCase(scene),
  };
}
