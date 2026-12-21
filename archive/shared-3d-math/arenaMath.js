/**
 * FANTASTIC STRIKE - Shared Arena Math & Collision
 * Single source of truth for movement vectors, AABB collisions, and raycasts.
 * Matches Three.js YXZ Euler rotation order: forward at yaw=0 is (0, 0, -1).
 */

import { ARENA_CONFIG, ARENA_OBSTACLES, PLAYER_CONFIG } from '../constants/gameConstants.js';

export function getForwardVectorXZ(yaw) {
  return {
    x: -Math.sin(yaw),
    z: -Math.cos(yaw)
  };
}

export function getRightVectorXZ(yaw) {
  return {
    x: Math.cos(yaw),
    z: -Math.sin(yaw)
  };
}

export function getLookDirection(yaw, pitch) {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch
  };
}

/**
 * Resolves a circle in XZ against arena perimeter and all obstacles.
 * Returns clamped/pushed-out { x, z }.
 */
export function resolveCircleArenaCollision(x, z, radius = PLAYER_CONFIG.RADIUS, obstacles = ARENA_OBSTACLES) {
  const limitX = ARENA_CONFIG.HALF_WIDTH - ARENA_CONFIG.WALL_THICKNESS * 0.5 - radius;
  const limitZ = ARENA_CONFIG.HALF_DEPTH - ARENA_CONFIG.WALL_THICKNESS * 0.5 - radius;

  let nx = Math.max(-limitX, Math.min(limitX, x));
  let nz = Math.max(-limitZ, Math.min(limitZ, z));

  // Two passes resolve corner squeezes smoothly
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      // Ignore elevated spires high above head level
      const bottomY = obs.y - obs.h * 0.5;
      if (bottomY > PLAYER_CONFIG.HEIGHT) continue;

      const halfW = obs.w * 0.5;
      const halfD = obs.d * 0.5;
      const closestX = Math.max(obs.x - halfW, Math.min(nx, obs.x + halfW));
      const closestZ = Math.max(obs.z - halfD, Math.min(nz, obs.z + halfD));

      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        } else {
          // Center is inside AABB; push out along shortest axis
          const left = nx - (obs.x - halfW);
          const right = obs.x + halfW - nx;
          const top = nz - (obs.z - halfD);
          const bottom = obs.z + halfD - nz;
          const minPen = Math.min(left, right, top, bottom);
          if (minPen === left) nx = obs.x - halfW - radius;
          else if (minPen === right) nx = obs.x + halfW + radius;
          else if (minPen === top) nz = obs.z - halfD - radius;
          else nz = obs.z + halfD + radius;
        }
      }
    }

    nx = Math.max(-limitX, Math.min(limitX, nx));
    nz = Math.max(-limitZ, Math.min(limitZ, nz));
  }

  return { x: nx, z: nz };
}

/**
 * Steps player position given normalized move input, yaw, speed, and dt.
 */
export function stepPlayerMovement(x, z, moveX, moveY, yaw, speed, dt) {
  let len = Math.hypot(moveX, moveY);
  let mx = moveX;
  let my = moveY;
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  const fwd = getForwardVectorXZ(yaw);
  const right = getRightVectorXZ(yaw);
  const vx = (fwd.x * my + right.x * mx) * speed;
  const vz = (fwd.z * my + right.z * mx) * speed;
  return resolveCircleArenaCollision(x + vx * dt, z + vz * dt, PLAYER_CONFIG.RADIUS);
}

/**
 * Slab method ray-vs-AABB intersection.
 * Returns hit distance t >= 0 or null if no hit within maxDist.
 */
export function rayIntersectAABB(origin, dir, boxMin, boxMax, maxDist) {
  let tmin = 0;
  let tmax = maxDist;

  // X
  if (Math.abs(dir.x) < 1e-8) {
    if (origin.x < boxMin.x || origin.x > boxMax.x) return null;
  } else {
    const inv = 1 / dir.x;
    let t1 = (boxMin.x - origin.x) * inv;
    let t2 = (boxMax.x - origin.x) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Y
  if (Math.abs(dir.y) < 1e-8) {
    if (origin.y < boxMin.y || origin.y > boxMax.y) return null;
  } else {
    const inv = 1 / dir.y;
    let t1 = (boxMin.y - origin.y) * inv;
    let t2 = (boxMax.y - origin.y) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Z
  if (Math.abs(dir.z) < 1e-8) {
    if (origin.z < boxMin.z || origin.z > boxMax.z) return null;
  } else {
    const inv = 1 / dir.z;
    let t1 = (boxMin.z - origin.z) * inv;
    let t2 = (boxMax.z - origin.z) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

/**
 * Raycast against arena walls, floor, ceiling, and cover obstacles.
 * Returns closest distance hit (or maxDist).
 */
export function raycastArenaWorld(origin, dir, maxDist, obstacles = ARENA_OBSTACLES) {
  let closest = maxDist;

  // Floor (y = 0)
  if (dir.y < -1e-6) {
    const t = -origin.y / dir.y;
    if (t >= 0 && t < closest) closest = t;
  }

  // Perimeter walls
  const innerX = ARENA_CONFIG.HALF_WIDTH - ARENA_CONFIG.WALL_THICKNESS * 0.5;
  const innerZ = ARENA_CONFIG.HALF_DEPTH - ARENA_CONFIG.WALL_THICKNESS * 0.5;
  if (Math.abs(dir.x) > 1e-6) {
    const tx = ((dir.x > 0 ? innerX : -innerX) - origin.x) / dir.x;
    if (tx >= 0 && tx < closest) {
      const hitY = origin.y + dir.y * tx;
      if (hitY >= 0 && hitY <= ARENA_CONFIG.WALL_HEIGHT) closest = tx;
    }
  }
  if (Math.abs(dir.z) > 1e-6) {
    const tz = ((dir.z > 0 ? innerZ : -innerZ) - origin.z) / dir.z;
    if (tz >= 0 && tz < closest) {
      const hitY = origin.y + dir.y * tz;
      if (hitY >= 0 && hitY <= ARENA_CONFIG.WALL_HEIGHT) closest = tz;
    }
  }

  // Obstacles
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const t = rayIntersectAABB(
      origin,
      dir,
      { x: o.x - o.w * 0.5, y: o.y - o.h * 0.5, z: o.z - o.d * 0.5 },
      { x: o.x + o.w * 0.5, y: o.y + o.h * 0.5, z: o.z + o.d * 0.5 },
      closest
    );
    if (t !== null && t < closest) closest = t;
  }

  return closest;
}

/**
 * Ray-vs-vertical cylinder (player hitbox from y=0 to y=height).
 * Returns { t, headshot } or null.
 */
export function rayIntersectPlayerCylinder(origin, dir, px, pz, radius = PLAYER_CONFIG.HIT_RADIUS, height = PLAYER_CONFIG.HIT_HEIGHT, maxDist = 60) {
  const ox = origin.x - px;
  const oz = origin.z - pz;

  const a = dir.x * dir.x + dir.z * dir.z;
  let bestT = null;

  if (a > 1e-6) {
    const b = 2 * (ox * dir.x + oz * dir.z);
    const c = ox * ox + oz * oz - radius * radius;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sqrtDisc = Math.sqrt(disc);
      const t1 = (-b - sqrtDisc) / (2 * a);
      const t2 = (-b + sqrtDisc) / (2 * a);
      for (const t of [t1, t2]) {
        if (t >= 0.05 && t <= maxDist) {
          const hy = origin.y + dir.y * t;
          if (hy >= 0 && hy <= height) {
            bestT = t;
            break;
          }
        }
      }
    }
  }

  // Also check top cap for aerial shots
  if (dir.y < -1e-6 && bestT === null) {
    const tCap = (height - origin.y) / dir.y;
    if (tCap >= 0.05 && tCap <= maxDist) {
      const hx = origin.x + dir.x * tCap - px;
      const hz = origin.z + dir.z * tCap - pz;
      if (hx * hx + hz * hz <= radius * radius) {
        bestT = tCap;
      }
    }
  }

  if (bestT === null) return null;
  const hitY = origin.y + dir.y * bestT;
  return {
    t: bestT,
    hitY,
    headshot: hitY >= height * 0.72
  };
}
