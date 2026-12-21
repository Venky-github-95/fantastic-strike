import * as THREE from 'three';

/**
 * Lightweight pooled laser beams, impact sparks, muzzle flashes, and burst rings.
 * Disposes cleanly and scales particle counts based on graphics preset.
 */
export class EffectsManager {
  constructor(scene, maxParticles = 90) {
    this.scene = scene;
    this.maxParticles = maxParticles;
    this.beams = [];
    this.rings = [];
    this.sparks = [];
    this.flashes = [];

    // Shared geometries to minimize GPU memory & draw overhead
    this.beamCoreGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 6, 1, true);
    this.beamGlowGeo = new THREE.CylinderGeometry(0.085, 0.085, 1, 6, 1, true);
    this.sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.ringGeo = new THREE.RingGeometry(0.18, 0.32, 18);
    this.flashGeo = new THREE.SphereGeometry(0.18, 8, 8);

    this.upVec = new THREE.Vector3(0, 1, 0);
    this.tmpStart = new THREE.Vector3();
    this.tmpEnd = new THREE.Vector3();
    this.tmpDir = new THREE.Vector3();
    this.tmpMid = new THREE.Vector3();
  }

  setMaxParticles(count) {
    this.maxParticles = count;
  }

  spawnLaserBeam(origin, end, colorHex = '#00f0ff') {
    this.tmpStart.set(origin.x, origin.y, origin.z);
    this.tmpEnd.set(end.x, end.y, end.z);
    this.tmpDir.subVectors(this.tmpEnd, this.tmpStart);
    const dist = this.tmpDir.length();
    if (dist < 0.05) return;

    this.tmpMid.addVectors(this.tmpStart, this.tmpEnd).multiplyScalar(0.5);
    const dirNorm = this.tmpDir.normalize();
    const color = new THREE.Color(colorHex);

    const group = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const core = new THREE.Mesh(this.beamCoreGeo, coreMat);
    const glow = new THREE.Mesh(this.beamGlowGeo, glowMat);
    core.scale.set(1, dist, 1);
    glow.scale.set(1, dist, 1);
    group.add(glow, core);
    group.position.copy(this.tmpMid);
    group.quaternion.setFromUnitVectors(this.upVec, dirNorm);

    this.scene.add(group);
    this.beams.push({
      group,
      coreMat,
      glowMat,
      age: 0,
      life: 0.14
    });

    // Muzzle flash
    this.spawnFlash(origin, colorHex, 0.08);
  }

  spawnFlash(pos, colorHex = '#00f0ff', life = 0.09) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.flashGeo, mat);
    mesh.position.set(pos.x, pos.y, pos.z);
    this.scene.add(mesh);
    this.flashes.push({ mesh, mat, age: 0, life });
  }

  spawnImpact(pos, colorHex = '#00f0ff', isHitPlayer = false, isElimination = false) {
    const color = new THREE.Color(colorHex);

    // Expanding shock ring
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.set(pos.x, pos.y, pos.z);
    ring.lookAt(pos.x, pos.y + 1, pos.z);
    this.scene.add(ring);
    this.rings.push({
      mesh: ring,
      mat: ringMat,
      age: 0,
      life: isElimination ? 0.5 : 0.24,
      maxScale: isElimination ? 4.2 : isHitPlayer ? 2.1 : 1.3
    });

    // Spark burst capped by graphics preset
    const desiredCount = isElimination ? 18 : isHitPlayer ? 10 : 6;
    const roomLeft = Math.max(0, this.maxParticles - this.sparks.length);
    const count = Math.min(desiredCount, roomLeft);

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(pos.x, pos.y, pos.z);
      const speed = (isElimination ? 5.5 : 3.2) + Math.random() * (isElimination ? 6 : 4);
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const vel = new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi) * speed,
        Math.sin(phi) * speed + (isElimination ? 2.5 : 1.2),
        Math.sin(theta) * Math.cos(phi) * speed
      );
      const scale = isElimination ? 1.2 : 0.75;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        mat,
        vel,
        age: 0,
        life: (isElimination ? 0.55 : 0.28) + Math.random() * 0.2
      });
    }
  }

  update(dt, camera) {
    // Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      const t = b.age / b.life;
      if (t >= 1) {
        this.scene.remove(b.group);
        b.coreMat.dispose();
        b.glowMat.dispose();
        this.beams.splice(i, 1);
        continue;
      }
      const fade = 1 - t;
      b.coreMat.opacity = fade * 0.95;
      b.glowMat.opacity = fade * 0.65;
      b.group.scale.x = 0.5 + fade * 0.7;
      b.group.scale.z = 0.5 + fade * 0.7;
    }

    // Flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      const t = f.age / f.life;
      if (t >= 1) {
        this.scene.remove(f.mesh);
        f.mat.dispose();
        this.flashes.splice(i, 1);
        continue;
      }
      f.mat.opacity = (1 - t) * 0.9;
      f.mesh.scale.setScalar(1 + t * 1.8);
    }

    // Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const t = r.age / r.life;
      if (t >= 1) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      r.mat.opacity = (1 - t) * 0.85;
      r.mesh.scale.setScalar(0.5 + t * r.maxScale);
      if (camera) r.mesh.quaternion.copy(camera.quaternion);
    }

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      const t = s.age / s.life;
      if (t >= 1) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      s.vel.y -= 11 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.mesh.position.y < 0.05) {
        s.mesh.position.y = 0.05;
        s.vel.y *= -0.35;
      }
      s.mesh.rotation.x += 9 * dt;
      s.mesh.rotation.y += 7 * dt;
      s.mat.opacity = 1 - t;
      s.mesh.scale.setScalar((1 - t) * 0.9 + 0.1);
    }
  }

  clear() {
    for (const b of this.beams) {
      this.scene.remove(b.group);
      b.coreMat.dispose();
      b.glowMat.dispose();
    }
    this.beams = [];
    for (const f of this.flashes) {
      this.scene.remove(f.mesh);
      f.mat.dispose();
    }
    this.flashes = [];
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    }
    this.rings = [];
    for (const s of this.sparks) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    this.sparks = [];
  }

  dispose() {
    this.clear();
    this.beamCoreGeo.dispose();
    this.beamGlowGeo.dispose();
    this.sparkGeo.dispose();
    this.ringGeo.dispose();
    this.flashGeo.dispose();
  }
}
