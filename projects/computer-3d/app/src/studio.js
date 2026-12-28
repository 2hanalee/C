// 재질, 조명, 배경. 제품 사진 스튜디오처럼 큰 조명판이 검은 표면에 비치게 한다.
import * as THREE from 'three';
import keycapsUrl from './assets/keycaps.webp?inline';
import decalsUrl from './assets/decals.webp?inline';
import pcbUrl from './assets/pcb.webp?inline';
import aoFloorUrl from './assets/ao_floor.webp?inline';
import aoKeyboard from './assets/ao_keyboard.webp?inline';
import aoMouse from './assets/ao_mouse.webp?inline';
import aoMonitor from './assets/ao_monitor.webp?inline';
import aoTower from './assets/ao_tower.webp?inline';
import aoInside from './assets/ao_inside.webp?inline';

const AO = { keyboard: aoKeyboard, mouse: aoMouse, monitor: aoMonitor, tower: aoTower, inside: aoInside };

// 이름: [색, 거칠기, 금속성, 표면 결의 세기]
const SURFACES = {
  plastic: ['#232428', 0.42, 0, 0.35],
  plastic_soft: ['#26282b', 0.6, 0, 0.3],
  plastic_gloss: ['#121316', 0.15, 0, 0],
  metal_paint: ['#242529', 0.4, 0.25, 0],
  keycap: ['#ffffff', 0.44, 0, 0],
  mouse_shell: ['#1b1c1f', 0.28, 0, 0.05],
  black: ['#060607', 0.7, 0, 0],
  rubber: ['#111213', 0.88, 0, 0.3],
  metal: ['#b4b9bf', 0.34, 1, 0.1],
  metal_dark: ['#3b3e43', 0.42, 0.9, 0.2],
  chrome: ['#eef0f2', 0.08, 1, 0],
  heatsink: ['#5b6675', 0.4, 0.9, 0.1],
  copper: ['#c9774a', 0.3, 1, 0],
  gold: ['#d8ab4e', 0.3, 1, 0],
  pcb: ['#ffffff', 0.45, 0.1, 0],
  pcb_plain: ['#143a33', 0.45, 0.1, 0],
  chip: ['#1a1b1e', 0.5, 0, 0.1],
  choke: ['#53575c', 0.55, 0.3, 0.1],
  cap: ['#c8cdd3', 0.3, 0.9, 0],
  cap_mark: ['#22367c', 0.5, 0, 0],
  slot_blue: ['#2a66c8', 0.5, 0, 0],
  ram_metal: ['#a32a2e', 0.32, 0.75, 0.1],
  fan: ['#232529', 0.36, 0, 0],
  usb_blue: ['#1f62d8', 0.45, 0, 0],
  jack_pink: ['#d4738e', 0.45, 0, 0],
  jack_green: ['#6fb14c', 0.45, 0, 0],
  cable_dark: ['#121314', 0.55, 0, 0],
  cable_red: ['#b3262a', 0.5, 0, 0],
  cloth: ['#202226', 1, 0, 1],
  stitch: ['#3b3e44', 0.9, 0, 0],
};
const LIGHTS = { led: '#59d5ff', led_amber: '#ffae3b', accent: '#3f8cff' };

function load(url, srgb) {
  return new Promise((resolve, reject) => new THREE.TextureLoader().load(url, (tex) => {
    tex.flipY = false;
    tex.anisotropy = 8;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    resolve(tex);
  }, undefined, reject));
}

/** 사출 플라스틱의 미세한 우둘투둘함 */
function grain() {
  const n = 256;
  const h = new Float32Array(n * n);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < h.length; i++) h[i] = rnd();
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  const soft = (x, y) => (at(x, y) * 2 + at(x + 1, y) + at(x - 1, y) + at(x, y + 1) + at(x, y - 1)) / 6;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = new THREE.Vector3(soft(x - 1, y) - soft(x + 1, y), soft(x, y - 1) - soft(x, y + 1), 0.9).normalize();
    data.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], (y * n + x) * 4);
  }
  const tex = new THREE.DataTexture(data, n, n);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** 물체 묶음마다 음영 지도가 달라서 재질을 (이름, 묶음)별로 하나씩 만든다. */
export async function makeMaterials() {
  const [keycaps, decals, pcb] = await Promise.all([load(keycapsUrl, true), load(decalsUrl, true), load(pcbUrl, true)]);
  const ao = Object.fromEntries(await Promise.all(Object.entries(AO).map(async ([k, url]) => {
    const tex = await load(url);
    tex.channel = 1;
    return [k, tex];
  })));
  const normal = grain();
  const cache = new Map();
  return (name, group) => {
    const id = `${name}|${group}`;
    if (cache.has(id)) return cache.get(id);
    let m;
    if (name === 'decal') {
      m = new THREE.MeshStandardMaterial({ map: decals, transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
    } else if (LIGHTS[name]) {
      m = new THREE.MeshStandardMaterial({ color: '#111', emissive: LIGHTS[name], emissiveIntensity: 1.6, roughness: 0.4 });
    } else {
      const [color, roughness, metalness, bump] = SURFACES[name];
      m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      if (bump) { m.normalMap = normal; m.normalScale.setScalar(bump); }
      if (name === 'keycap') m.map = keycaps;
      if (name === 'pcb') m.map = pcb;
      if (ao[group]) { m.aoMap = ao[group]; m.aoMapIntensity = 1; }
    }
    m.name = name;
    cache.set(id, m);
    return m;
  };
}

/** 표면에 비칠 스튜디오: 밝은 벽, 큰 조명판, 윤곽을 잡아 주는 어두운 판 */
export function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  const panel = (color, power, w, h, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.43, 0.45), side: THREE.BackSide })));
  panel('#ffffff', 7, 26, 12, [-14, 26, -6]);   // 위쪽 뒤 큰 조명
  panel('#eaf2ff', 5, 9, 26, [-30, 8, 6]);      // 왼쪽 세로 조명
  panel('#fff4e6', 4, 7, 24, [30, 10, 10]);     // 오른쪽 세로 조명
  panel('#ffffff', 2.2, 34, 5, [0, 12, 32]);    // 앞쪽 가로 조명
  panel('#000000', 1, 60, 18, [0, -14, 26]);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(48, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.62, 0.62) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -6;
  s.add(floor);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(s, 0.012).texture;
  pmrem.dispose();
  return env;
}

export function addLights(scene) {
  const sun = new THREE.DirectionalLight('#ffffff', 1.5);
  sun.position.set(-45, 85, 45);
  sun.target.position.set(8, 0, -5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 65, bottom: -65, near: 10, far: 220 });
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.35;
  sun.shadow.radius = 7;
  scene.add(sun, sun.target);
  return sun;
}

/** 흰 바닥: 구워 둔 접촉 그림자 + 실시간 그림자 */
export async function addFloor(scene) {
  const img = (await load(aoFloorUrl)).image;
  const c = document.createElement('canvas');
  [c.width, c.height] = [img.width, img.height];
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < px.data.length; i += 4) {
    // 물체에서 먼 곳의 잡티는 지우고, 가장자리로 갈수록 사라지게 한다
    const n = i / 4;
    const [u, v] = [(n % c.width) / c.width * 2 - 1, Math.floor(n / c.width) / c.height * 2 - 1];
    const fade = Math.min(1, Math.max(0, (1 - Math.hypot(u, v)) * 3));
    const dark = Math.max(0, 0.86 - px.data[i] / 255) / 0.86 * fade * 255;
    px.data[i] = px.data[i + 1] = px.data[i + 2] = dark;
  }
  g.putImageData(px, 0, 0);
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 140),
    new THREE.MeshBasicMaterial({ color: '#0a0c10', alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: 0.85, depthWrite: false }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(5, 0.01, -5);
  const cast = new THREE.Mesh(new THREE.PlaneGeometry(400, 300), new THREE.ShadowMaterial({ opacity: 0.13, depthWrite: false }));
  cast.rotation.x = -Math.PI / 2;
  cast.position.y = 0.005;
  cast.receiveShadow = true;
  for (const m of [contact, cast]) m.userData.ghost = true;
  contact.renderOrder = -2;
  cast.renderOrder = -1;
  scene.add(contact, cast);
}
