import crypto from 'node:crypto';
import {
  GAME_MODES,
  MATCH_CONFIG,
  PLAYER_COLORS,
  TEAMS,
  WEAPON_CONFIG
} from '../../../shared/constants/gameConstants.js';
import {
  buildMarkerPayload,
  sanitizePlayerName
} from '../../../shared/validation/validators.js';

export function generateMarkerId(slotIndex) {
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `M${slotIndex + 1}-${rand}`;
}

export function getPlayerColor(mode, teamId, slotIndex) {
  if (mode === GAME_MODES.TEAMS) {
    return PLAYER_COLORS[teamId] || PLAYER_COLORS[TEAMS.TEAM_A];
  }
  return PLAYER_COLORS.ffaPalette[slotIndex % PLAYER_COLORS.ffaPalette.length];
}

export function createPlayerState({
  socketId,
  name,
  slotIndex,
  roomCode,
  mode,
  teamId,
  isHost = false
}) {
  const markerId = generateMarkerId(slotIndex);
  const markerPayload = buildMarkerPayload({ roomCode, markerId, teamId });

  return {
    id: crypto.randomUUID(),
    reconnectToken: crypto.randomBytes(16).toString('hex'),
    socketId,
    name: sanitizePlayerName(name),
    slotIndex,
    teamId,
    colorHex: getPlayerColor(mode, teamId, slotIndex),
    markerId,
    markerPayload,
    isHost,
    ready: isHost,
    connected: true,
    disconnectedAt: null,

    // Combat state
    health: MATCH_CONFIG.MAX_HEALTH,
    maxHealth: MATCH_CONFIG.MAX_HEALTH,
    alive: true,
    respawnAt: 0,
    spawnProtectedUntil: 0,

    // Weapon state
    ammo: WEAPON_CONFIG.MAX_AMMO,
    maxAmmo: WEAPON_CONFIG.MAX_AMMO,
    reloading: false,
    reloadEndsAt: 0,
    lastShotAt: 0,
    recentShotIds: [],

    // Match statistics
    score: 0,
    hits: 0,
    shotsFired: 0,
    rejectedShots: 0,
    eliminations: 0,
    deaths: 0,
    streak: 0,
    bestStreak: 0
  };
}

export function reassignPlayerTeam(player, roomCode, mode, newTeamId) {
  player.teamId = newTeamId;
  player.colorHex = getPlayerColor(mode, newTeamId, player.slotIndex);
  player.markerPayload = buildMarkerPayload({
    roomCode,
    markerId: player.markerId,
    teamId: newTeamId
  });
}

export function resetPlayerForMatch(player) {
  player.health = MATCH_CONFIG.MAX_HEALTH;
  player.alive = true;
  player.respawnAt = 0;
  player.spawnProtectedUntil = Date.now() + MATCH_CONFIG.SPAWN_PROTECTION_SECONDS * 1000;
  player.ammo = WEAPON_CONFIG.MAX_AMMO;
  player.reloading = false;
  player.reloadEndsAt = 0;
  player.lastShotAt = 0;
  player.recentShotIds = [];
  player.score = 0;
  player.hits = 0;
  player.shotsFired = 0;
  player.rejectedShots = 0;
  player.eliminations = 0;
  player.deaths = 0;
  player.streak = 0;
  player.bestStreak = 0;
}

export function serializePlayerPublic(player, now = Date.now()) {
  return {
    id: player.id,
    name: player.name,
    slotIndex: player.slotIndex,
    teamId: player.teamId,
    colorHex: player.colorHex,
    markerId: player.markerId,
    markerPayload: player.markerPayload,
    isHost: player.isHost,
    ready: player.ready,
    connected: player.connected,
    health: player.health,
    maxHealth: player.maxHealth,
    alive: player.alive,
    shielded: player.spawnProtectedUntil > now,
    respawnInSeconds: !player.alive && player.respawnAt > now
      ? Number(((player.respawnAt - now) / 1000).toFixed(1))
      : 0,
    ammo: player.ammo,
    maxAmmo: player.maxAmmo,
    reloading: player.reloading,
    reloadProgress: player.reloading
      ? Math.max(0, Math.min(1, 1 - (player.reloadEndsAt - now) / WEAPON_CONFIG.RELOAD_DURATION_MS))
      : 0,
    score: player.score,
    hits: player.hits,
    shotsFired: player.shotsFired,
    eliminations: player.eliminations,
    deaths: player.deaths,
    streak: player.streak
  };
}
