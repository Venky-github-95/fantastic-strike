import * as THREE from 'three';

/**
 * Offline Practice Mode Target Manager.
 * Spawns static, strafing, and hovering holographic neon targets around the arena.
 * Runs 100% offline with zero network or backend requirement.
 */

const TARGET_LANES = [
  { x: 0, z: -12, moveAxis: 'x', amp: 5.5, speed: 1.5, color: 0x00f0ff, points: 100 },
  { x: -12.5, z: -4, moveAxis: 'z', amp: 4.5, speed: 1.7, color: 0xc84bff, points: 120 },
  { x: 12.5, z: -4, moveAxis: 'z', amp: 4.5, speed: 1.35, color: 0x3b82ff, points: 120 },
  { x: -6.5, z: 12.5, moveAxis: 'x', amp: 4.0, speed: 1.9, color: 0x28ffa8, points: 150 },
  { x: 6.5, z: 12.5, moveAxis: 'x', amp: 4.0, speed: 1.25, color: 0x00f0ff, points: 100 },
  { x: 0, z: -20, moveAxis: 'x', amp: 8.0, speed: 2.2, color: 0xff3b8d, points: 200 },
  { x: -18, z: 0, moveAxis: 'z', amp: 6.0, speed: 1.6, color: 0xc84bff, points: 150 },
  { x: 18, z: 0, moveAxis: 'z', amp: 6.0, speed: 1.85, color: 0x28ffa8, points: 150 }
];

export class PracticeMode {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.targets = [];
    this.active = false;
    this.score = 0;
    this.hits = 0;
    this.shots = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.duration = 60;
    this.timeRemaining = 60;
    this.lastHitTime = 0;
  }

  start() {
    this.clear();
    this.active = true;
    this.score = 0;
    this.hits = 0;
    this.shots = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.timeRemaining = this.duration;
    this.lastHitTime = 0;

    TARGET_LANES.forEach((lane, i) => {
      const target = this._createTargetMesh(lane, i);
      this.group.add(target.mesh);
      this.targets.push(target);
    });
  }

  _createTargetMesh(lane, idx) {
    const mesh = new THREE.Group();
    const color = new THREE.Color(lane.color);

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.08, 8, 24),
      new THREE.MeshBasicMaterial({ color })
    );
    const inner = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    const glowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.64, 24),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide
      })
    );
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.22, 1.0, 8),
      new THREE.MeshStandardMaterial({ color: 0x162242, metalness: 0.7, roughness: 0.4 })
    );
    pedestal.position.y = -0.9;

    mesh.add(outer, inner, glowDisc, pedestal);
    const baseY = 1.65 + (idx % 2) * 0.45;
    mesh.position.set(lane.x, baseY, lane.z);

    return {
      id: `target-${idx}`,
      lane,
      mesh,
      inner,
      outer,
      baseY,
      phase: idx * 0.9,
      radius: 0.85,
      alive: true,
      respawnTimer: 0,
      colorHex: `#${color.getHexString()}`
    };
  }

  update(dt, elapsed, camera) {
    if (!this.active) return false;

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (performance.now() - this.lastHitTime > 3200) {
      this.combo = 0;
    }

    for (const t of this.targets) {
      if (!t.alive) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.alive = true;
          t.mesh.visible = true;
          t.mesh.scale.setScalar(0.1);
        }
        continue;
      }

      if (t.mesh.scale.x < 1) {
        const s = Math.min(1, t.mesh.scale.x + dt * 5);
        t.mesh.scale.setScalar(s);
      }

      const offset = Math.sin(elapsed * t.lane.speed + t.phase) * t.lane.amp;
      t.mesh.position.x = t.lane.x + (t.lane.moveAxis === 'x' ? offset : 0);
      t.mesh.position.z = t.lane.z + (t.lane.moveAxis === 'z' ? offset : 0);
      t.mesh.position.y = t.baseY + Math.sin(elapsed * 2.1 + t.phase) * 0.25;

      if (camera) {
        t.outer.lookAt(camera.position);
      }
      t.inner.rotation.y += dt * 3.0;
      t.inner.rotation.x += dt * 1.8;
    }

    return this.timeRemaining <= 0;
  }

  /**
   * Raycast against active targets using sphere intersection.
   */
  checkShot(origin, dir, maxDist) {
    this.shots += 1;
    let bestTarget = null;
    let bestT = maxDist;

    for (const t of this.targets) {
      if (!t.alive) continue;
      const cx = t.mesh.position.x;
      const cy = t.mesh.position.y;
      const cz = t.mesh.position.z;

      const ox = origin.x - cx;
      const oy = origin.y - cy;
      const oz = origin.z - cz;
      const b = ox * dir.x + oy * dir.y + oz * dir.z;
      const c = ox * ox + oy * oy + oz * oz - t.radius * t.radius;
      const disc = b * b - c;
      if (disc < 0) continue;

      const dist = -b - Math.sqrt(disc);
      if (dist >= 0.1 && dist < bestT) {
        bestT = dist;
        bestTarget = t;
      }
    }

    if (!bestTarget) return null;

    bestTarget.alive = false;
    bestTarget.mesh.visible = false;
    bestTarget.respawnTimer = 2.0;

    this.hits += 1;
    this.combo += 1;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    this.lastHitTime = performance.now();
    const earned = bestTarget.lane.points * Math.min(4, 1 + Math.floor((this.combo - 1) / 3));
    this.score += earned;

    return {
      target: bestTarget,
      dist: bestT,
      earned,
      combo: this.combo,
      position: {
        x: origin.x + dir.x * bestT,
        y: origin.y + dir.y * bestT,
        z: origin.z + dir.z * bestT
      }
    };
  }

  getResults() {
    return {
      score: this.score,
      hits: this.hits,
      shots: this.shots,
      accuracy: this.shots > 0 ? Math.round((this.hits / this.shots) * 100) : 0,
      bestCombo: this.bestCombo
    };
  }

  clear() {
    this.active = false;
    for (const t of this.targets) {
      this.group.remove(t.mesh);
      t.mesh.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
    }
    this.targets = [];
  }

  dispose() {
    this.clear();
    this.scene.remove(this.group);
  }
}
