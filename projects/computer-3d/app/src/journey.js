// 키 한 번의 신호가 부품을 지나 모니터까지 가는 길
import * as THREE from 'three';
import { KB, mats } from './scene.js';

const DURATION = 1500;

export class Journey {
  #points;
  #stops;
  #start = null;
  #onArrive = null;

  constructor(scene, { pc, screen }) {
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    const screenAt = screen.getWorldPosition(v());
    const back = pc.at('usb');
    // [위치, 도착하면 보일 이름, 빛낼 부품]
    const route = [
      [v(KB.x, KB.top + 1, KB.z), '키보드'],
      [v(KB.x + KB.w / 2 + 1.2, 3, KB.z - 7)],
      [v(16.5, 0.6, -6)],
      [v(back.x - 3, 1, back.z)],
      [back, 'USB 컨트롤러', 'usb'],
      [pc.at('cpu', 1), 'CPU', 'cpu'],
      [pc.at('memory', 1), '메모리', 'memory'],
      [pc.at('gpu', 6), '그래픽 장치', 'gpu'],
      [v(17, 14, -19)],
      [screenAt, '모니터'],
    ];
    this.#points = route.map((r) => r[0]);
    this.#stops = route.map(([, label, part]) => ({ label, part: part && pc.parts[part] }));
    this.line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(this.#points),
      new THREE.LineBasicMaterial({ color: '#2338d6', transparent: true, opacity: 0.35, depthTest: false }),
    );
    this.dot = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#2338d6', depthTest: false }),
    );
    this.line.renderOrder = 1;
    this.dot.renderOrder = 2;
    this.dot.visible = this.line.visible = false;
    scene.add(this.line, this.dot);
  }

  get label() {
    return this.#start === null ? null : this.stop?.label;
  }

  /** 앞의 신호가 가는 중이면 바로 도착시키고 새 신호를 보낸다. */
  send(from, onArrive) {
    this.finish();
    this.#points[0].copy(from);
    this.line.geometry.setFromPoints(this.#points);
    this.#onArrive = onArrive;
    this.#start = performance.now();
    this.dot.visible = this.line.visible = true;
  }

  finish() {
    if (this.#start === null) return;
    this.#start = null;
    this.#light(null);
    this.dot.visible = this.line.visible = false;
    this.#onArrive();
  }

  update(now) {
    if (this.#start === null) return;
    const t = Math.max(0, (now - this.#start) / DURATION);
    if (t >= 1) return this.finish();
    const at = t * (this.#points.length - 1);
    const i = Math.floor(at);
    this.dot.position.lerpVectors(this.#points[i], this.#points[i + 1], at - i);
    // 이름은 점에서 가장 가까운 부품을 따른다
    this.#light(this.#stops.slice(0, Math.round(at) + 1).findLast((s) => s.label));
  }

  #light(stop) {
    if (stop === this.stop) return;
    if (this.stop?.part) this.stop.part.material = mats.part;
    this.stop = stop;
    if (stop?.part) stop.part.material = mats.active;
  }
}
