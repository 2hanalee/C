// 키 한 번의 신호가 부품을 지나 모니터까지 가는 길
import * as THREE from 'three';

const DURATION = 1900;
const BLUE = '#1f6bff';

export class Journey {
  #curve;
  #stops;
  #start = null;
  #onArrive = null;
  #route;

  constructor(scene, { center, named }) {
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    const lift = (name) => center(name).add(v(-2.5, 0.5, 2.5));
    // [지나는 점, 그곳의 이름, 빛낼 부품]
    this.#route = [
      [v(), '키보드'],
      [v(-6, 1.6, 0), '키보드'],
      [v(4, 0.5, -6.5)],
      [v(18, 0.5, -12)],
      [v(20, 0.5, -24)],
      [center('part_usb'), 'USB 컨트롤러', 'part_usb'],
      [lift('part_cpu'), 'CPU', 'part_cpu'],
      [lift('part_memory'), '메모리', 'part_memory'],
      [lift('part_gpu'), '그래픽 장치', 'part_gpu'],
      [v(20, 4, -30)],
      [v(4, 1, -27)],
      [v(-9, 14, -20)],
      [center('screen'), '모니터'],
    ];
    this.#stops = this.#route.map(([, label, part]) => ({ label, part }));
    this.glow = new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.5, depthTest: false, depthWrite: false });
    this.overlays = {};
    for (const { part } of this.#stops) {
      if (!part) continue;
      const g = new THREE.Group();
      named[part].updateWorldMatrix(true, true);
      named[part].traverse((o) => {
        if (!o.isMesh || o.material.name === 'decal') return;
        const m = new THREE.Mesh(o.geometry, this.glow);
        m.matrixAutoUpdate = false;
        m.matrix.copy(o.matrixWorld);
        m.renderOrder = 5;
        g.add(m);
      });
      g.visible = false;
      this.overlays[part] = g;
      scene.add(g);
    }
    this.line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false }));
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }));
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 16), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.65, depthTest: false }));
    this.line.renderOrder = 6;
    this.halo.renderOrder = 7;
    this.dot.renderOrder = 8;
    this.#show(false);
    scene.add(this.line, this.halo, this.dot);
    for (const o of [this.line, this.halo, this.dot, ...Object.values(this.overlays)]) o.traverse((c) => { c.userData.ghost = true; });
  }

  get label() { return this.#start === null ? null : this.stop?.label; }

  /** 앞의 신호가 가는 중이면 바로 도착시키고 새 신호를 보낸다. */
  send(from, onArrive) {
    this.finish();
    const points = this.#route.map(([p]) => p);
    points[0].copy(from);
    this.#curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    this.line.geometry.dispose();
    this.line.geometry = new THREE.TubeGeometry(this.#curve, 160, 0.16, 6);
    this.#onArrive = onArrive;
    this.#start = performance.now();
    this.#show(true);
  }

  finish() {
    if (this.#start === null) return;
    this.#start = null;
    this.#light(null);
    this.#show(false);
    this.#onArrive();
  }

  update(now) {
    if (this.#start === null) return;
    const t = Math.max(0, (now - this.#start) / DURATION);
    if (t >= 1) return this.finish();
    this.#curve.getPoint(t, this.dot.position);
    this.halo.position.copy(this.dot.position);
    // 이름은 점에서 가장 가까운 부품을 따른다
    this.#light(this.#stops.slice(0, Math.round(t * (this.#stops.length - 1)) + 1).findLast((s) => s.label));
  }

  #show(on) { this.dot.visible = this.halo.visible = this.line.visible = on; }

  #light(stop) {
    if (stop === this.stop) return;
    if (this.stop?.part) this.overlays[this.stop.part].visible = false;
    this.stop = stop;
    if (stop?.part) this.overlays[stop.part].visible = true;
  }
}
