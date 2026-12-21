/**
 * FANTASTIC STRIKE - Shared Validation & Non-Biometric Marker Codec
 */

import {
  GAME_MODES,
  MARKER_CONFIG,
  PLAYER_CONFIG,
  ROOM_CONFIG,
  TEAM_CODES,
  TEAMS
} from '../constants/gameConstants.js';

const ROOM_CODE_REGEX = new RegExp(`^[${ROOM_CONFIG.CODE_ALPHABET}]{${ROOM_CONFIG.CODE_LENGTH}}$`);
const MARKER_ID_REGEX = /^M[1-6]-[A-F0-9]{4}$/;
const SHOT_ID_REGEX = /^[a-zA-Z0-9_-]{4,40}$/;

const TEAM_CODE_TO_ID = Object.freeze({
  F: TEAMS.FFA,
  A: TEAMS.TEAM_A,
  B: TEAMS.TEAM_B
});

export function sanitizePlayerName(rawName) {
  if (typeof rawName !== 'string') return 'Striker';
  const cleaned = rawName
    .replace(/[\u0000-\u001F\u007F<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PLAYER_CONFIG.MAX_NAME_LENGTH);
  return cleaned.length >= 2 ? cleaned : 'Striker';
}

export function normalizeRoomCode(rawCode) {
  if (typeof rawCode !== 'string') return '';
  return rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CONFIG.CODE_LENGTH);
}

export function isValidRoomCode(code) {
  return typeof code === 'string' && ROOM_CODE_REGEX.test(code);
}

export function isValidGameMode(mode) {
  return mode === GAME_MODES.FFA || mode === GAME_MODES.TEAMS;
}

export function isValidTeamForMode(teamId, mode) {
  if (mode === GAME_MODES.FFA) return teamId === TEAMS.FFA;
  if (mode === GAME_MODES.TEAMS) return teamId === TEAMS.TEAM_A || teamId === TEAMS.TEAM_B;
  return false;
}

/**
 * Deterministic 16-bit FNV-1a hex checksum (4 uppercase hex chars).
 * Rejects tampered/accidental QR strings on both Android client and Node server.
 */
export function computeMarkerChecksum(basePayload) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < basePayload.length; i++) {
    hash ^= basePayload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

export function buildMarkerPayload({ roomCode, markerId, teamId }) {
  const teamCode = TEAM_CODES[teamId] || 'F';
  const base = `${MARKER_CONFIG.PROTOCOL}|${roomCode}|${markerId}|${teamCode}`;
  const checksum = computeMarkerChecksum(base);
  return `${base}|${checksum}`;
}

export function parseAndVerifyMarkerPayload(raw) {
  if (typeof raw !== 'string') return { valid: false, reason: 'invalid_type' };
  const trimmed = raw.trim().toUpperCase();
  const parts = trimmed.split('|');
  if (parts.length !== 5) return { valid: false, reason: 'bad_format' };

  const [protocol, roomCode, markerId, teamCode, checksum] = parts;
  if (protocol !== MARKER_CONFIG.PROTOCOL) return { valid: false, reason: 'bad_protocol' };
  if (!isValidRoomCode(roomCode)) return { valid: false, reason: 'bad_room_code' };
  if (!MARKER_ID_REGEX.test(markerId)) return { valid: false, reason: 'bad_marker_id' };
  if (!TEAM_CODE_TO_ID[teamCode]) return { valid: false, reason: 'bad_team_code' };

  const base = `${protocol}|${roomCode}|${markerId}|${teamCode}`;
  const expected = computeMarkerChecksum(base);
  if (checksum !== expected) return { valid: false, reason: 'bad_checksum' };

  return {
    valid: true,
    roomCode,
    markerId,
    teamId: TEAM_CODE_TO_ID[teamCode],
    payload: trimmed
  };
}

export function validateShootRequest(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, reason: 'invalid_payload' };
  }

  // Strictly refuse any unexpected camera/image/video fields
  if ('frame' in payload || 'image' in payload || 'video' in payload || 'photo' in payload) {
    return { valid: false, reason: 'media_upload_prohibited' };
  }

  const shotId = typeof payload.shotId === 'string' && SHOT_ID_REGEX.test(payload.shotId)
    ? payload.shotId
    : null;
  if (!shotId) return { valid: false, reason: 'missing_shot_id' };

  const clientTimestamp = typeof payload.clientTimestamp === 'number' && Number.isFinite(payload.clientTimestamp)
    ? payload.clientTimestamp
    : Date.now();

  const rawMarker = typeof payload.markerPayload === 'string' ? payload.markerPayload : '';
  const hasMarker = rawMarker.length > 0;
  const parsedMarker = hasMarker ? parseAndVerifyMarkerPayload(rawMarker) : null;

  // Optional direct person-lock mode (no QR card required — best for FFA/small private rooms)
  const targetMode = payload.targetMode === 'direct' ? 'direct' : 'marker';
  const hitZone = payload.hitZone === 'head' ? 'head' : 'body';
  const directTargetPlayerId = typeof payload.targetPlayerId === 'string' && payload.targetPlayerId.length > 0
    ? payload.targetPlayerId.slice(0, 64)
    : null;

  const occlusionBlocked = Boolean(payload.occlusionBlocked);

  return {
    valid: true,
    shotId,
    clientTimestamp,
    targetMode,
    hitZone,
    directTargetPlayerId,
    hasTarget: hasMarker || (targetMode === 'direct' && Boolean(directTargetPlayerId)),
    marker: parsedMarker,
    occlusionBlocked
  };
}
