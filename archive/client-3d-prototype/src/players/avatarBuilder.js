import * as THREE from 'three';

/**
 * Builds a sleek low-poly futuristic laser-tag player avatar.
 * Supports walk bob, limb swing, blaster pitch, muzzle world position,
 * hit flash, spawn shield dome, and floating name/health badge.
 */

function createNameTagTexture(name, colorHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle dark pill background
  ctx.fillStyle = 'rgba(5, 10, 26, 0.72)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 42, 21);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 14), 128, 30);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export function createPlayerAvatar({ name = 'Striker', colorHex = '#00f0ff', isLocal = false } = {}) {
  const root = new THREE.Group();
  const bodyColor = new THREE.Color(0x111a2e);
  const accentColor = new THREE.Color(colorHex);

  const armorMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.35,
    metalness: 0.72
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.3
  });

  // Legs group for walk swing
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.2, 0.72, 0);
  const legGeo = new THREE.BoxGeometry(0.22, 0.68, 0.24);
  const leftLeg = new THREE.Mesh(legGeo, armorMat);
  leftLeg.position.y = -0.34;
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), trimMat);
  leftBoot.position.set(0, -0.65, -0.04);
  leftLegPivot.add(leftLeg, leftBoot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.2, 0.72, 0);
  const rightLeg = new THREE.Mesh(legGeo, armorMat);
  rightLeg.position.y = -0.34;
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), trimMat);
  rightBoot.position.set(0, -0.65, -0.04);
  rightLegPivot.add(rightLeg, rightBoot);

  // Upper body group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 1.08;

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.72, 0.38), armorMat);
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), trimMat);
  chestCore.position.set(0, 0.08, -0.2);

  // Backpack power pack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.18), armorMat);
  pack.position.set(0, 0.06, 0.25);
  const packBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.05), trimMat);
  packBar.position.set(0, 0.12, 0.35);

  // Shoulder pauldrons
  const pauldronGeo = new THREE.BoxGeometry(0.24, 0.2, 0.42);
  const leftPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  leftPauldron.position.set(-0.44, 0.26, 0);
  const rightPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  rightPauldron.position.set(0.44, 0.26, 0);

  const trimStripeGeo = new THREE.BoxGeometry(0.26, 0.05, 0.44);
  const leftStripe = new THREE.Mesh(trimStripeGeo, trimMat);
  leftStripe.position.set(-0.44, 0.34, 0);
  const rightStripe = new THREE.Mesh(trimStripeGeo, trimMat);
  rightStripe.position.set(0.44, 0.34, 0);

  // Head / Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56, 0);
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.44), armorMat);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.08), trimMat);
  visor.position.set(0, 0.03, -0.21);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.38), trimMat);
  crest.position.set(0, 0.21, 0.02);
  headGroup.add(helmet, visor, crest);

  // Weapon arm pivot (tracks aim pitch)
  const blasterPivot = new THREE.Group();
  blasterPivot.position.set(0.42, 0.14, -0.12);

  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.62), armorMat);
  gunBody.position.set(0, 0, -0.32);
  const gunRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.68), trimMat);
  gunRail.position.set(0, 0.09, -0.36);
  const muzzleTip = new THREE.Object3D();
  muzzleTip.position.set(0, 0.02, -0.72);
  blasterPivot.add(gunBody, gunRail, muzzleTip);

  torsoGroup.add(
    chest,
    chestCore,
    pack,
    packBar,
    leftPauldron,
    rightPauldron,
    leftStripe,
    rightStripe,
    headGroup,
    blasterPivot
  );

  // Ground neon halo ring under feet
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.6, 24), ringMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.03;

  // Spawn protection energy shield sphere
  const shieldMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.22,
    wireframe: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), shieldMat);
  shieldMesh.position.y = 1.0;
  shieldMesh.visible = false;

  root.add(leftLegPivot, rightLegPivot, torsoGroup, baseRing, shieldMesh);

  // Enemy floating name tag + health bar
  let nameSprite = null;
  let hpBarFill = null;
  let hpGroup = null;
  let nameTex = null;

  if (!isLocal) {
    nameTex = createNameTagTexture(name, colorHex);
    const nameMat = new THREE.SpriteMaterial({
      map: nameTex,
      transparent: true,
      depthTest: false
    });
    nameSprite = new THREE.Sprite(nameMat);
    nameSprite.scale.set(1.75, 0.44, 1);
    nameSprite.position.set(0, 2.38, 0);
    root.add(nameSprite);

    hpGroup = new THREE.Group();
    hpGroup.position.set(0, 2.08, 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x050a18, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.02, 0.075),
      new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide })
    );
    hpBarFill.position.z = 0.005;
    hpGroup.add(bg, hpBarFill);
    root.add(hpGroup);
  }

  let walkCycle = 0;
  let hitFlash = 0;

  return {
    root,
    headGroup,
    torsoGroup,
    blasterPivot,
    muzzleTip,
    shieldMesh,
    setVisible(visible) {
      root.visible = visible;
    },
    setFirstPersonMode(enabled) {
      headGroup.visible = !enabled;
      torsoGroup.visible = !enabled;
      leftLegPivot.visible = !enabled;
      rightLegPivot.visible = !enabled;
      baseRing.visible = !enabled;
    },
    setPitch(pitch) {
      blasterPivot.rotation.x = pitch * 0.9;
      headGroup.rotation.x = pitch * 0.35;
    },
    setShielded(shielded) {
      shieldMesh.visible = shielded;
    },
    setHealth(hp, maxHp = 100) {
      if (!hpBarFill) return;
      const ratio = Math.max(0.001, Math.min(1, hp / maxHp));
      hpBarFill.scale.x = ratio;
      hpBarFill.position.x = -(1 - ratio) * 0.51;
      hpBarFill.material.color.set(ratio < 0.3 ? '#ff3b6b' : colorHex);
    },
    triggerHitFlash() {
      hitFlash = 0.16;
    },
    getMuzzleWorldPosition(target = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      muzzleTip.getWorldPosition(target);
      return target;
    },
    updateAnimation(dt, speedRatio, camera) {
      if (speedRatio > 0.05) {
        walkCycle += dt * (8 + speedRatio * 5);
        const swing = Math.sin(walkCycle) * 0.55 * Math.min(1, speedRatio);
        leftLegPivot.rotation.x = swing;
        rightLegPivot.rotation.x = -swing;
        torsoGroup.position.y = 1.08 + Math.abs(Math.cos(walkCycle)) * 0.06;
      } else {
        leftLegPivot.rotation.x *= 0.82;
        rightLegPivot.rotation.x *= 0.82;
        torsoGroup.position.y += (1.08 - torsoGroup.position.y) * 0.18;
      }

      if (shieldMesh.visible) {
        shieldMesh.rotation.y += dt * 1.4;
        shieldMesh.rotation.x += dt * 0.7;
      }

      if (hitFlash > 0) {
        hitFlash = Math.max(0, hitFlash - dt);
        armorMat.emissive.set(0xffffff);
        armorMat.emissiveIntensity = hitFlash * 4.5;
      } else if (armorMat.emissiveIntensity > 0) {
        armorMat.emissiveIntensity = 0;
      }

      if (hpGroup && camera) {
        hpGroup.quaternion.copy(camera.quaternion);
      }
    },
    dispose() {
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      if (nameTex) nameTex.dispose();
    }
  };
}
