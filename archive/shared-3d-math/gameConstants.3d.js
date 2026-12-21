/**
 * FANTASTIC STRIKE - Shared Game Constants
 * Single source of truth used by both the Node.js server and Three.js client.
 */

export const GAME_TITLE = 'FANTASTIC STRIKE';
export const GAME_VERSION = '1.0.0';

export const ROOM_CONFIG = Object.freeze({
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 4,
  CODE_LENGTH: 6,
  CODE_ALPHABET: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  DISCONNECT_GRACE_MS: 30000,
  MAX_ROOMS: 200
});

export const MATCH_CONFIG = Object.freeze({
  DURATION_SECONDS: 180,
  COUNTDOWN_SECONDS: 3,
  RESPAWN_DELAY_SECONDS: 3.0,
  SPAWN_PROTECTION_SECONDS: 1.5,
  SCORE_LIMIT: 15,
  POINTS_PER_TAG: 1,
  POINTS_PER_HEADSHOT: 1,
  HIT_DAMAGE: 25,
  MAX_HEALTH: 100,
  TICK_RATE_HZ: 20,
  SNAPSHOT_INTERVAL_MS: 50
});

export const WEAPON_CONFIG = Object.freeze({
  MAX_AMMO: 12,
  FIRE_COOLDOWN_MS: 220,
  RELOAD_DURATION_MS: 1450,
  RANGE: 60,
  DASH_COOLDOWN_MS: 2600,
  DASH_DURATION_MS: 220,
  DASH_SPEED_MULTIPLIER: 2.35
});

export const PLAYER_CONFIG = Object.freeze({
  RADIUS: 0.58,
  HEIGHT: 1.9,
  EYE_HEIGHT: 1.52,
  MOVE_SPEED: 7.4,
  SPRINT_MULTIPLIER: 1.42,
  HIT_RADIUS: 0.72,
  HIT_HEIGHT: 1.98,
  MIN_PITCH: -0.68,
  MAX_PITCH: 0.72,
  MAX_NAME_LENGTH: 16
});

export const PLAYER_PALETTE = Object.freeze([
  { id: 'cyan', name: 'Cyan Pulse', hex: '#00f0ff', int: 0x00f0ff, accent: '#0077ff' },
  { id: 'magenta', name: 'Nova Violet', hex: '#c84bff', int: 0xc84bff, accent: '#ff2fd4' },
  { id: 'blue', name: 'Ion Blue', hex: '#3b82ff', int: 0x3b82ff, accent: '#00f0ff' },
  { id: 'lime', name: 'Volt Mint', hex: '#28ffa8', int: 0x28ffa8, accent: '#00c8ff' }
]);

export const ARENA_CONFIG = Object.freeze({
  WIDTH: 48,
  DEPTH: 48,
  HALF_WIDTH: 24,
  HALF_DEPTH: 24,
  WALL_HEIGHT: 6.5,
  WALL_THICKNESS: 1.0
});

/**
 * Symmetrical futuristic arena cover geometry.
 * Each obstacle is an axis-aligned box: { id, x, y, z, w, h, d, color, kind }
 * where (x, y, z) is the box CENTER.
 */
export const ARENA_OBSTACLES = Object.freeze([
  // Central reactor core pillar
  { id: 'core-base', x: 0, y: 1.15, z: 0, w: 3.4, h: 2.3, d: 3.4, color: 'cyan', kind: 'core' },
  { id: 'core-spire', x: 0, y: 3.8, z: 0, w: 1.4, h: 3.2, d: 1.4, color: 'purple', kind: 'spire' },

  // Inner low tactical cover around center
  { id: 'inner-n', x: 0, y: 0.85, z: -7.5, w: 6.2, h: 1.7, d: 0.9, color: 'cyan', kind: 'barrier' },
  { id: 'inner-s', x: 0, y: 0.85, z: 7.5, w: 6.2, h: 1.7, d: 0.9, color: 'cyan', kind: 'barrier' },
  { id: 'inner-w', x: -7.5, y: 0.85, z: 0, w: 0.9, h: 1.7, d: 6.2, color: 'purple', kind: 'barrier' },
  { id: 'inner-e', x: 7.5, y: 0.85, z: 0, w: 0.9, h: 1.7, d: 6.2, color: 'purple', kind: 'barrier' },

  // Four glowing mid-arena monolith pillars
  { id: 'pillar-nw', x: -10.5, y: 2.4, z: -10.5, w: 2.2, h: 4.8, d: 2.2, color: 'blue', kind: 'pillar' },
  { id: 'pillar-ne', x: 10.5, y: 2.4, z: -10.5, w: 2.2, h: 4.8, d: 2.2, color: 'purple', kind: 'pillar' },
  { id: 'pillar-sw', x: -10.5, y: 2.4, z: 10.5, w: 2.2, h: 4.8, d: 2.2, color: 'purple', kind: 'pillar' },
  { id: 'pillar-se', x: 10.5, y: 2.4, z: 10.5, w: 2.2, h: 4.8, d: 2.2, color: 'blue', kind: 'pillar' },

  // Outer flank walls (L-shaped cover near each spawn bay)
  { id: 'bay-nw-1', x: -16.2, y: 1.15, z: -14.0, w: 5.2, h: 2.3, d: 0.9, color: 'cyan', kind: 'wall' },
  { id: 'bay-ne-1', x: 16.2, y: 1.15, z: -14.0, w: 5.2, h: 2.3, d: 0.9, color: 'purple', kind: 'wall' },
  { id: 'bay-sw-1', x: -16.2, y: 1.15, z: 14.0, w: 5.2, h: 2.3, d: 0.9, color: 'purple', kind: 'wall' },
  { id: 'bay-se-1', x: 16.2, y: 1.15, z: 14.0, w: 5.2, h: 2.3, d: 0.9, color: 'cyan', kind: 'wall' },

  { id: 'bay-nw-2', x: -14.0, y: 1.15, z: -16.2, w: 0.9, h: 2.3, d: 4.8, color: 'blue', kind: 'wall' },
  { id: 'bay-ne-2', x: 14.0, y: 1.15, z: -16.2, w: 0.9, h: 2.3, d: 4.8, color: 'blue', kind: 'wall' },
  { id: 'bay-sw-2', x: -14.0, y: 1.15, z: 16.2, w: 0.9, h: 2.3, d: 4.8, color: 'blue', kind: 'wall' },
  { id: 'bay-se-2', x: 14.0, y: 1.15, z: 16.2, w: 0.9, h: 2.3, d: 4.8, color: 'blue', kind: 'wall' },

  // Side corridor low energy shields
  { id: 'side-n-w', x: -5.5, y: 0.78, z: -17.5, w: 3.8, h: 1.56, d: 0.8, color: 'blue', kind: 'barrier' },
  { id: 'side-n-e', x: 5.5, y: 0.78, z: -17.5, w: 3.8, h: 1.56, d: 0.8, color: 'blue', kind: 'barrier' },
  { id: 'side-s-w', x: -5.5, y: 0.78, z: 17.5, w: 3.8, h: 1.56, d: 0.8, color: 'blue', kind: 'barrier' },
  { id: 'side-s-e', x: 5.5, y: 0.78, z: 17.5, w: 3.8, h: 1.56, d: 0.8, color: 'blue', kind: 'barrier' },
  { id: 'side-w-n', x: -17.5, y: 0.78, z: -5.5, w: 0.8, h: 1.56, d: 3.8, color: 'cyan', kind: 'barrier' },
  { id: 'side-w-s', x: -17.5, y: 0.78, z: 5.5, w: 0.8, h: 1.56, d: 3.8, color: 'cyan', kind: 'barrier' },
  { id: 'side-e-n', x: 17.5, y: 0.78, z: -5.5, w: 0.8, h: 1.56, d: 3.8, color: 'purple', kind: 'barrier' },
  { id: 'side-e-s', x: 17.5, y: 0.78, z: 5.5, w: 0.8, h: 1.56, d: 3.8, color: 'purple', kind: 'barrier' }
]);

/**
 * Corner spawn points facing inward toward center.
 */
export const SPAWN_POINTS = Object.freeze([
  { x: -19.5, z: -19.5, yaw: -Math.PI * 0.75 },
  { x: 19.5, z: 19.5, yaw: Math.PI * 0.25 },
  { x: 19.5, z: -19.5, yaw: Math.PI * 0.75 },
  { x: -19.5, z: 19.5, yaw: -Math.PI * 0.25 },
  { x: 0, z: -20.5, yaw: Math.PI },
  { x: 0, z: 20.5, yaw: 0 },
  { x: -20.5, z: 0, yaw: -Math.PI * 0.5 },
  { x: 20.5, z: 0, yaw: Math.PI * 0.5 }
]);

export const GRAPHICS_PRESETS = Object.freeze({
  low: {
    label: 'Low (Battery Saver)',
    pixelRatioCap: 1.0,
    antialias: false,
    shadows: false,
    particles: 40,
    fogDensity: 0.016,
    showMotes: false
  },
  medium: {
    label: 'Medium (Balanced)',
    pixelRatioCap: 1.35,
    antialias: true,
    shadows: false,
    particles: 90,
    fogDensity: 0.013,
    showMotes: true
  },
  high: {
    label: 'High (Ultra Neon)',
    pixelRatioCap: 2.0,
    antialias: true,
    shadows: true,
    particles: 160,
    fogDensity: 0.011,
    showMotes: true
  }
});

export const ROOM_STATES = Object.freeze({
  LOBBY: 'lobby',
  COUNTDOWN: 'countdown',
  PLAYING: 'playing',
  ENDED: 'ended'
});
