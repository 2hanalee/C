// Blender에서 만든 모델(model/build.py)을 불러와 재질과 역할을 붙인다. 단위는 cm.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import glbUrl from './assets/computer.glb?inline';
import { addFloor, addLights, makeMaterials, studioEnvironment } from './studio.js';

export const PAD = { x: 21, z: 10, w: 26, d: 20 };
export const MOUSE = { w: 7, d: 11.8 };

const KINDS = { mouse_body: 'mouse-body', mouse_base: 'mouse-body', mouse_left: 'mouse-left', screen: 'screen' };
const INERT = ['mouse_right', 'mouse_wheel', 'pad', 'keyboard_frame', 'led_caps', 'led_lang', 'led_power'];
const CASTERS = ['mouse_', 'monitor_', 'tower_', 'keyboard_frame', 'cable_'];
const groupOf = (name) => {
  if (/^(key_|keyboard|led_(caps|lang|power))/.test(name)) return 'keyboard';
  if (name.startsWith('mouse')) return 'mouse';
  if (/^(monitor|led_monitor|screen)/.test(name)) return 'monitor';
  if (/^(tower|led_tower|led_disk)/.test(name)) return 'tower';
  if (name.startsWith('part_')) return 'inside';
  return 'none';
};

function decodeInline(url) {
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export async function buildScene(renderer, screenCanvas) {
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 1.25;
  const sun = addLights(scene);
  const [material, gltf] = await Promise.all([
    makeMaterials(),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(decodeInline(glbUrl), ''),
    addFloor(scene),
  ]);
  const root = gltf.scene;
  scene.add(root);

  const tex = new THREE.CanvasTexture(screenCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // 이름 있는 물체를 모은다. 재질이 여러 개면 그 아래에 조각 메시가 달려 있다.
  const named = {};
  // 불러오는 쪽에서 겹치는 이름에 번호를 붙이므로 원래 이름으로 되돌린다
  root.traverse((o) => {
    o.name = o.userData.name ?? '';
    if (o.name) named[o.name] = o;
  });
  const keys = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    let top = o;
    while (top && !/^(key_|led_|mouse_|part_|tower_|monitor_(shell|stand)|screen$|pad$|keyboard_frame|cable_)/.test(top.name)) top = top.parent;
    const name = top?.name ?? '';
    const source = o.material.name;
    o.userData.owner = name;
    if (source === 'screen') {
      o.material = new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.22, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 1, envMapIntensity: 0.35 });
    } else o.material = material(source, groupOf(name));
    if (name.startsWith('led_')) o.material = o.material.clone();
    o.receiveShadow = source !== 'screen' && source !== 'decal';
    o.castShadow = source !== 'decal' && CASTERS.some((c) => name.startsWith(c));
    if (name.startsWith('key_')) {
      const code = name.slice(4);
      o.userData = { owner: name, kind: 'key', code, restY: o.position.y };
      keys.set(code, o);
    } else if (KINDS[name]) o.userData.kind = KINDS[name];
    else if (INERT.includes(name)) o.userData.kind = 'inert';
  });

  // 마우스 전선. 마우스를 따라 움직이므로 여기서 만든다.
  const cable = new THREE.Mesh(new THREE.BufferGeometry(), material('cable_dark', 'none'));
  cable.castShadow = true;
  cable.userData.ghost = true;
  scene.add(cable);
  const bendCable = () => {
    const { x, y, z } = named.mouse.position;
    const points = [[x, y + 1.3, z - 5.2], [x, y + 1.1, z - 7.4], [x - 0.4, 0.2 + y * 0.5, z - 10.5], [x * 0.55 + 7.5, 0.4, -6.5], [16.5, 0.28, -13], [19.2, 0.28, -22], [22, 0.6, -28.5], [27, 5, -32], [33, 22, -30], [33.5, 27, -28]];
    cable.geometry.dispose();
    cable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), 130, 0.2, 8);
  };

  // 본체 전원 버튼을 누르는 자리. 보이지 않고 눌리기만 한다.
  const power = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  power.position.set(0, 13.1, 19.2);
  power.userData = { kind: 'power', owner: 'power' };
  named.tower.add(power);

  // 묶음의 위치를 바꾸지 않도록 투명해지는 재질은 따로 복사해 둔다
  const inner = new Set();
  for (const [name, obj] of Object.entries(named)) if (name.startsWith('part_')) obj.traverse((o) => o.isMesh && inner.add(o.material));
  const shell = new Shell(inner, [named.tower_side, named.tower_shell, named.tower_front]);
  return {
    scene, keys, tex, shell, named, bendCable, power, sun,
    mouse: named.mouse,
    screen: named.screen,
    leds: { caps: named.led_caps, lang: named.led_lang },
    center: (name) => new THREE.Box3().setFromObject(named[name]).getCenter(new THREE.Vector3()),
  };
}

/** 본체 겉면. 투명해지면 윤곽선만 빛나는 설계도 모습이 된다. */
class Shell {
  amount = 0;
  target = 0;
  #meshes = [];
  #lines = new THREE.LineBasicMaterial({ color: '#2f7dff', transparent: true, opacity: 0 });

  #inner;

  constructor(inner, objects) {
    this.#inner = inner;
    this.#shade();
    for (const obj of objects) obj.traverse((o) => { if (o.isMesh) this.#meshes.push(o); });
    const copies = new Map();
    for (const o of this.#meshes) {
      if (!copies.has(o.material)) copies.set(o.material, o.material.clone());
      o.material = copies.get(o.material);
      o.userData.wasTransparent = o.material.transparent;
      if (o.material.name === 'decal') continue;
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 32), this.#lines);
      line.visible = false;
      o.add(line);
      o.userData.line = line;
    }
  }

  /** 닫혀 있을 때 속은 어둡다. 통풍구 틈으로만 살짝 보인다. */
  #shade() {
    for (const m of this.#inner) {
      m.userData.base ??= m.color.clone();
      m.color.copy(m.userData.base).multiplyScalar(0.05 + 0.95 * this.amount);
      m.envMapIntensity = 0.1 + 1.1 * this.amount;
    }
  }

  /** 모습이 바뀌었으면 true */
  update(k) {
    if (Math.abs(this.target - this.amount) < 0.002) {
      if (this.amount === this.target) return false;
      this.amount = this.target;
    } else this.amount += (this.target - this.amount) * k;
    const a = this.amount;
    this.#shade();
    this.#lines.opacity = a * 0.5;
    for (const o of this.#meshes) {
      const see = a > 0.01;
      const m = o.material;
      if (m.transparent !== (see || o.userData.wasTransparent)) { m.transparent = see || o.userData.wasTransparent; m.needsUpdate = true; }
      m.opacity = 1 - a * 0.95;
      m.depthWrite = !see;
      o.castShadow = a < 0.5 && m.name !== 'decal';
      if (o.userData.line) o.userData.line.visible = see;
    }
    return true;
  }
}
