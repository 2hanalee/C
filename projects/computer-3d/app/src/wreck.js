// 34대째에서 컴퓨터가 터지는 장면. 진짜 모델의 부품을 복사해 흩뜨리고, 진짜 컴퓨터는 등 뒤에 그대로 둔다.
import * as THREE from 'three';

const PIECE = /^(key_|mouse_(body|base|left|right|wheel)|part_|tower_(shell|side|front)|monitor_(shell|stand)|screen$|pad$|keyboard_frame)/;
// 큰 조각부터 차례로 놓는 자리. 겹쳐 보이지 않게 정해 둔다.
const SPOTS = [[24, -20], [-24, -22], [-2, -4], [-26, 8], [27, 12], [4, -34], [2, 15], [46, -4], [-47, -8], [-6, -20]];
const FLIGHT = 1.5;
const SMOKE = 5;

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function softDot(inner, outer) {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner);
  r.addColorStop(1, outer);
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 금이 간 꺼진 화면 */
function crackedGlass() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 576 });
  const g = c.getContext('2d');
  g.fillStyle = '#07080a';
  g.fillRect(0, 0, 1024, 576);
  for (let i = 0; i < 26; i++) {
    let [x, y, a] = [610, 240, (i / 26) * Math.PI * 2];
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += (Math.random() - 0.5) * 0.7; x += Math.cos(a) * 95; y += Math.sin(a) * 95; g.lineTo(x, y); }
    g.strokeStyle = `rgba(215,230,240,${0.35 + Math.random() * 0.5})`;
    g.lineWidth = 1 + Math.random() * 3;
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.2, emissive: '#fff', emissiveMap: t, envMapIntensity: 0.3 });
}

export class Wreck {
  group = new THREE.Group();
  time = 0;
  #pieces = [];
  #puffs = [];
  #owned = [];

  /** radius: 카메라가 서 있는 곳에서 컴퓨터까지의 거리. 이 둘레를 따라 키캡이 등 뒤까지 떨어져 있다. */
  constructor(world, viewer) {
    const burnt = new Map();
    const glass = crackedGlass();
    const burn = (m) => {
      if (m.name !== 'decal' && !m.name) return glass;
      if (!burnt.has(m)) {
        const c = m.clone();
        if (m.userData.base) c.color.copy(m.userData.base);
        c.color.multiplyScalar(0.5);
        c.envMapIntensity = 1;
        c.opacity = 1;
        c.depthWrite = m.name !== 'decal';
        c.transparent = m.name === 'decal';
        c.emissive?.set('#000');
        burnt.set(m, c);
      }
      return burnt.get(m);
    };
    const found = Object.entries(world.named).filter(([name]) => PIECE.test(name)).map(([name, source]) => {
      source.updateWorldMatrix(true, true);
      const body = new THREE.Group();
      const parts = [];
      const collect = (o) => {
        if (o !== source && PIECE.test(o.name)) return;
        if (o.isMesh) {
          const m = new THREE.Mesh(o.geometry, name === 'screen' ? glass : burn(o.material));
          m.applyMatrix4(o.matrixWorld);
          m.castShadow = o.material.name !== 'decal';
          m.receiveShadow = m.castShadow;
          parts.push(m);
        }
        o.children.forEach(collect);
      };
      collect(source);
      if (!parts.length) return null;
      body.add(...parts);
      const box = new THREE.Box3().setFromObject(body);
      const center = box.getCenter(V(0, 0, 0));
      for (const m of parts) m.position.sub(center);
      body.position.copy(center);
      return { name, body, from: center, size: box.getSize(V(0, 0, 0)) };
    }).filter(Boolean).sort((a, b) => b.size.length() - a.size.length());

    let key = 0;
    found.forEach((p, i) => {
      const [x, z] = SPOTS[i] ?? this.#scatter();
      const to = V(x, 0, z);
      if (p.name.startsWith('key_') && key++ % 3 === 0) {
        // 뒤로 이어지는 키캡 길. 돌아보라는 단서가 된다.
        const side = key % 2 ? 1 : -1;
        const angle = side * (0.45 + ((key / 3) % 11) * 0.22);
        const r = viewer.z * (0.8 + Math.random() * 0.35);
        to.set(viewer.x + Math.sin(angle) * r, 0, viewer.z - Math.cos(angle) * r);
      }
      // 가장 얇은 쪽이 위아래가 되게 눕힌다
      const { x: w, y: h, z: d } = p.size;
      const flat = new THREE.Quaternion();
      if (w <= h && w <= d) flat.setFromAxisAngle(V(0, 0, 1), Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1));
      else if (d <= h) flat.setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
      const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.16, 0, (Math.random() - 0.5) * 0.16));
      const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i < SPOTS.length ? (Math.random() - 0.5) * 1.1 : Math.random() * 6.28);
      p.rest = lean.multiply(turn).multiply(flat);
      const m = new THREE.Matrix4().makeRotationFromQuaternion(p.rest).elements;
      to.y = (Math.abs(m[1]) * w + Math.abs(m[5]) * h + Math.abs(m[9]) * d) / 2 * 0.96;
      p.to = to;
      p.height = 18 + Math.random() * 34;
      p.last = FLIGHT * (0.65 + Math.random() * 0.35);
      p.axis = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      p.spin = 6 + Math.random() * 9;
      this.group.add(p.body);
      this.#pieces.push(p);
    });

    const flat = (w, h, material, y) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      m.rotation.x = -Math.PI / 2;
      m.position.set(3, y, -6);
      this.group.add(m);
      this.#owned.push(m.geometry, material);
      return m;
    };
    flat(400, 300, new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }), 0.005).receiveShadow = true;
    flat(210, 150, new THREE.MeshBasicMaterial({ map: softDot('rgba(14,12,11,.95)', 'rgba(18,16,15,0)'), transparent: true, depthWrite: false }), 0.01).renderOrder = -1;

    const smoke = softDot('rgba(70,68,66,.62)', 'rgba(70,68,66,0)');
    const fire = softDot('rgba(255,205,90,1)', 'rgba(255,80,10,0)');
    for (let i = 0; i < 26; i++) {
      const hot = i < 9;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: hot ? fire : smoke, transparent: true, depthWrite: false, toneMapped: false }));
      const angle = Math.random() * 6.28;
      this.#puffs.push({ s, hot, from: V((Math.random() - 0.5) * 50, 8 + Math.random() * 14, -12 + (Math.random() - 0.5) * 24), drift: V(Math.cos(angle) * 9, 7 + Math.random() * 9, Math.sin(angle) * 5), size: 26 + Math.random() * 26, last: hot ? 0.8 + Math.random() * 0.4 : SMOKE * (0.6 + Math.random() * 0.4) });
      this.group.add(s);
      this.#owned.push(s.material);
    }
    this.#owned.push(glass, glass.emissiveMap, smoke, fire, ...burnt.values());
    this.update(0);
  }

  #scatter() {
    const a = Math.random() * 6.28;
    const r = 12 + Math.sqrt(Math.random()) * 40;
    return [Math.cos(a) * r * 1.15 + 2, Math.sin(a) * r * 0.62 - 4];
  }

  /** 조각이 날아가는 중이면 'flying', 연기만 남았으면 'smoke', 다 멎었으면 null */
  update(dt) {
    this.time += dt;
    const t = this.time;
    for (const p of this.#pieces) {
      const u = Math.min(1, t / p.last);
      // 앞 75%는 크게 날고, 나머지는 한 번 작게 튄다
      const hop = u < 0.75 ? p.height * 4 * (u / 0.75) * (1 - u / 0.75) : p.height * 0.4 * ((u - 0.75) / 0.25) * (1 - (u - 0.75) / 0.25);
      p.body.position.lerpVectors(p.from, p.to, 1 - (1 - u) ** 1.6);
      p.body.position.y = THREE.MathUtils.lerp(p.from.y, p.to.y, Math.min(1, u / 0.75)) + hop;
      p.body.quaternion.setFromAxisAngle(p.axis, p.spin * (1 - u) ** 1.5 * u * 2).multiply(new THREE.Quaternion().slerp(p.rest, Math.min(1, u * 1.15)));
    }
    for (const { s, hot, from, drift, size, last } of this.#puffs) {
      const u = Math.min(1, t / last);
      s.visible = u < 1;
      s.position.copy(from).addScaledVector(drift, t);
      s.scale.setScalar(size * (0.35 + (hot ? 1.3 : 1.1) * Math.sqrt(u)));
      s.material.opacity = (1 - u) ** (hot ? 1 : 1.4);
    }
    return t < FLIGHT + 0.1 ? 'flying' : t < SMOKE ? 'smoke' : null;
  }

  dispose() {
    this.group.removeFromParent();
    for (const o of this.#owned) o.dispose();
  }
}
