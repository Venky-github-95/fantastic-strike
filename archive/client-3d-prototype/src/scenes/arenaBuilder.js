import * as THREE from 'three';
import {
  ARENA_CONFIG,
  ARENA_OBSTACLES,
  PLAYER_PALETTE,
  SPAWN_POINTS
} from '@shared/constants/gameConstants.js';

const NEON_COLORS = {
  cyan: 0x00f0ff,
  purple: 0xb84dff,
  blue: 0x3b82ff
};

function createGridTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Deep cyber floor base
  ctx.fillStyle = '#090f20';
  ctx.fillRect(0, 0, size, size);

  // Subtle metallic tile shading
  ctx.fillStyle = '#0d152b';
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
      }
    }
  }

  // Minor grid lines
  ctx.strokeStyle = 'rgba(0, 210, 255, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Major glowing border
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 4;
  return tex;
}

function createWallTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b1226';
  ctx.fillRect(0, 0, size, size);

  // Sci-fi panel grooves
  ctx.strokeStyle = 'rgba(72, 130, 255, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x < size; x += 64) {
    ctx.strokeRect(x + 4, 8, 56, size - 16);
  }
  ctx.strokeStyle = 'rgba(184, 77, 255, 0.2)';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  return tex;
}

export function buildArena(scene, { showMotes = true } = {}) {
  const arenaGroup = new THREE.Group();
  const disposables = [];

  // Deep sci-fi atmosphere
  scene.background = new THREE.Color(0x040714);
  scene.fog = new THREE.FogExp2(0x060b1d, 0.013);

  // Lighting (lightweight & high-contrast neon look)
  const hemiLight = new THREE.HemisphereLight(0x5ea2ff, 0x130829, 1.15);
  arenaGroup.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xaad8ff, 1.15);
  dirLight.position.set(18, 32, 14);
  arenaGroup.add(dirLight);

  const coreLight = new THREE.PointLight(0x00f0ff, 18, 28, 1.5);
  coreLight.position.set(0, 5.2, 0);
  arenaGroup.add(coreLight);

  const violetLight = new THREE.PointLight(0xb84dff, 10, 32, 1.6);
  violetLight.position.set(-14, 4.5, 14);
  arenaGroup.add(violetLight);

  const blueLight = new THREE.PointLight(0x3b82ff, 10, 32, 1.6);
  blueLight.position.set(14, 4.5, -14);
  arenaGroup.add(blueLight);

  // Floor
  const floorTex = createGridTexture();
  disposables.push(floorTex);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.42,
    metalness: 0.58
  });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_CONFIG.WIDTH, ARENA_CONFIG.DEPTH),
    floorMat
  );
  floor.rotation.x = -Math.PI / 2;
  arenaGroup.add(floor);

  // Glowing center ring on floor
  const centerFloorRing = new THREE.Mesh(
    new THREE.RingGeometry(4.4, 4.85, 48),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide
    })
  );
  centerFloorRing.rotation.x = -Math.PI / 2;
  centerFloorRing.position.y = 0.025;
  arenaGroup.add(centerFloorRing);

  // Perimeter walls
  const wallTex = createWallTexture();
  disposables.push(wallTex);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: 0x182544,
    roughness: 0.5,
    metalness: 0.65
  });

  const wallH = ARENA_CONFIG.WALL_HEIGHT;
  const wallT = ARENA_CONFIG.WALL_THICKNESS;
  const halfW = ARENA_CONFIG.HALF_WIDTH;
  const halfD = ARENA_CONFIG.HALF_DEPTH;

  const wallSpecs = [
    { x: 0, z: -halfD, w: ARENA_CONFIG.WIDTH + wallT, d: wallT, stripColor: 0x00f0ff },
    { x: 0, z: halfD, w: ARENA_CONFIG.WIDTH + wallT, d: wallT, stripColor: 0xb84dff },
    { x: -halfW, z: 0, w: wallT, d: ARENA_CONFIG.DEPTH, stripColor: 0x3b82ff },
    { x: halfW, z: 0, w: wallT, d: ARENA_CONFIG.DEPTH, stripColor: 0x3b82ff }
  ];

  wallSpecs.forEach((ws) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ws.w, wallH, ws.d), wallMat);
    wall.position.set(ws.x, wallH * 0.5, ws.z);
    arenaGroup.add(wall);

    // Top and lower neon light rails
    const railMat = new THREE.MeshBasicMaterial({ color: ws.stripColor });
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(ws.w > ws.d ? ws.w - 0.8 : ws.w + 0.12, 0.16, ws.d > ws.w ? ws.d - 0.8 : ws.d + 0.12),
      railMat
    );
    topRail.position.set(ws.x, wallH - 0.18, ws.z);
    arenaGroup.add(topRail);

    const lowRail = new THREE.Mesh(
      new THREE.BoxGeometry(ws.w > ws.d ? ws.w - 0.8 : ws.w + 0.12, 0.1, ws.d > ws.w ? ws.d - 0.8 : ws.d + 0.12),
      railMat
    );
    lowRail.position.set(ws.x, 0.45, ws.z);
    arenaGroup.add(lowRail);
  });

  // Obstacles (generated directly from shared/constants/gameConstants.js!)
  const obsBaseMat = new THREE.MeshStandardMaterial({
    color: 0x101a36,
    roughness: 0.35,
    metalness: 0.72
  });

  const neonMats = {
    cyan: new THREE.MeshBasicMaterial({ color: NEON_COLORS.cyan }),
    purple: new THREE.MeshBasicMaterial({ color: NEON_COLORS.purple }),
    blue: new THREE.MeshBasicMaterial({ color: NEON_COLORS.blue })
  };

  for (const obs of ARENA_OBSTACLES) {
    const group = new THREE.Group();
    group.position.set(obs.x, obs.y, obs.z);

    const box = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h, obs.d), obsBaseMat);
    group.add(box);

    const nMat = neonMats[obs.color] || neonMats.cyan;

    // Top neon trim cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(obs.w + 0.08, 0.09, obs.d + 0.08), nMat);
    cap.position.y = obs.h * 0.5 - 0.08;
    group.add(cap);

    // Base glow strip
    if (obs.y - obs.h * 0.5 <= 0.1) {
      const baseStrip = new THREE.Mesh(new THREE.BoxGeometry(obs.w + 0.08, 0.06, obs.d + 0.08), nMat);
      baseStrip.position.y = -obs.h * 0.5 + 0.08;
      group.add(baseStrip);
    }

    // Vertical neon accent bars on pillars & core
    if (obs.kind === 'pillar' || obs.kind === 'core') {
      const vGeo = new THREE.BoxGeometry(0.11, obs.h * 0.88, obs.d + 0.12);
      const vBar = new THREE.Mesh(vGeo, nMat);
      group.add(vBar);
    }

    arenaGroup.add(group);
  }

  // Animated central floating reactor crystal + halo rings
  const coreOrbGroup = new THREE.Group();
  coreOrbGroup.position.set(0, 6.9, 0);

  const coreCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.1, 0),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true })
  );
  const coreInner = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.62, 0),
    new THREE.MeshBasicMaterial({ color: 0xc84bff })
  );
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.06, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff })
  );
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.5, 0.05, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xb84dff })
  );
  ring2.rotation.x = Math.PI * 0.4;
  coreOrbGroup.add(coreCrystal, coreInner, ring1, ring2);
  arenaGroup.add(coreOrbGroup);

  // Overhead neon arches for epic scale & spatial landmarks
  const archMat = new THREE.MeshBasicMaterial({ color: 0x16244a });
  const archGlowMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.75 });
  const archPositions = [-12, 0, 12];
  for (const z of archPositions) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ARENA_CONFIG.WIDTH, 0.45, 0.6), archMat);
    beam.position.set(0, 11.2, z);
    arenaGroup.add(beam);

    const glow = new THREE.Mesh(new THREE.BoxGeometry(ARENA_CONFIG.WIDTH - 2, 0.12, 0.25), archGlowMat);
    glow.position.set(0, 10.94, z);
    arenaGroup.add(glow);
  }

  // Glowing corner spawn pads
  SPAWN_POINTS.slice(0, 4).forEach((sp, i) => {
    const color = PLAYER_PALETTE[i % PLAYER_PALETTE.length].int;
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.48, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(sp.x, 0.03, sp.z);
    arenaGroup.add(pad);
  });

  // Distant dark futuristic skyline towers outside arena for atmosphere
  const towerMat = new THREE.MeshBasicMaterial({ color: 0x080f24 });
  const towerEdgeMat = new THREE.MeshBasicMaterial({ color: 0x1d3b7a });
  const towerCoords = [
    [-38, -36, 10, 28], [0, -44, 14, 34], [38, -38, 9, 26],
    [-42, 4, 11, 24], [42, 6, 12, 30],
    [-36, 38, 10, 22], [6, 44, 13, 28], [38, 36, 11, 26]
  ];
  towerCoords.forEach(([x, z, w, h]) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
    tower.position.set(x, h * 0.5 - 2, z);
    arenaGroup.add(tower);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.28, w + 0.3), towerEdgeMat);
    crown.position.set(x, h - 2.4, z);
    arenaGroup.add(crown);
  });

  // Optional floating neon dust motes
  let motes = null;
  if (showMotes) {
    const count = 120;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * ARENA_CONFIG.WIDTH * 0.92;
      positions[i * 3 + 1] = 1 + Math.random() * 10;
      positions[i * 3 + 2] = (Math.random() - 0.5) * ARENA_CONFIG.DEPTH * 0.92;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0x00f0ff,
      size: 0.16,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    motes = new THREE.Points(moteGeo, moteMat);
    arenaGroup.add(motes);
  }

  scene.add(arenaGroup);

  return {
    group: arenaGroup,
    setShowMotes(visible) {
      if (motes) motes.visible = visible;
    },
    update(dt, elapsed) {
      coreCrystal.rotation.y += dt * 0.85;
      coreCrystal.rotation.x += dt * 0.42;
      coreInner.rotation.y -= dt * 1.4;
      ring1.rotation.z += dt * 0.7;
      ring1.rotation.x = Math.sin(elapsed * 0.6) * 0.45;
      ring2.rotation.y -= dt * 0.6;
      coreOrbGroup.position.y = 6.9 + Math.sin(elapsed * 1.3) * 0.38;
      if (motes && motes.visible) {
        motes.rotation.y += dt * 0.015;
      }
    },
    dispose() {
      scene.remove(arenaGroup);
      arenaGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      disposables.forEach((t) => t.dispose());
    }
  };
}
