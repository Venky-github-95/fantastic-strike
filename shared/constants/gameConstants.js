/**
 * FANTASTIC STRIKE - Camera-Based Multiplayer Constants (Phase 1)
 *
 * Non-biometric marker format:
 *   FS1|<ROOM_CODE>|<MARKER_ID>|<TEAM_CODE>|<CHECKSUM4>
 * Example:
 *   FS1|AB23CD|M1-7F3A|A|9C4E
 *
 * TEAM_CODE: 'F' (FFA), 'A' (Team A), 'B' (Team B)
 */

export const GAME_TITLE = 'FANTASTIC STRIKE';
export const GAME_VERSION = '2.0.0-camera-alpha';

export const GAME_MODES = Object.freeze({
  FFA: 'ffa',
  TEAMS: 'teams'
});

export const TEAMS = Object.freeze({
  FFA: 'ffa',
  TEAM_A: 'team_a',
  TEAM_B: 'team_b'
});

export const TEAM_CODES = Object.freeze({
  [TEAMS.FFA]: 'F',
  [TEAMS.TEAM_A]: 'A',
  [TEAMS.TEAM_B]: 'B'
});

export const ROOM_CONFIG = Object.freeze({
  MIN_PLAYERS: 2,
  FFA_MAX_PLAYERS: 4,
  TEAMS_MAX_PLAYERS: 6,
  MAX_PER_TEAM: 3,
  CODE_LENGTH: 6,
  CODE_ALPHABET: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  DISCONNECT_GRACE_MS: 30000,
  MAX_ROOMS: 200
});

export const MATCH_CONFIG = Object.freeze({
  DURATION_SECONDS: 180,
  COUNTDOWN_SECONDS: 3,
  RESPAWN_DELAY_SECONDS: 4.0,
  SPAWN_PROTECTION_SECONDS: 2.0,
  FFA_SCORE_LIMIT: 10,
  TEAM_SCORE_LIMIT: 20,
  POINTS_PER_HIT: 10,
  POINTS_PER_ELIMINATION: 50,
  HIT_DAMAGE: 25,
  MAX_HEALTH: 100,
  SHOT_WINDOW_MAX_STALE_MS: 15000,
  RECENT_SHOT_CACHE_SIZE: 64
});

export const WEAPON_CONFIG = Object.freeze({
  MAX_AMMO: 10,
  FIRE_COOLDOWN_MS: 450,
  RELOAD_DURATION_MS: 1600
});

export const MARKER_CONFIG = Object.freeze({
  PROTOCOL: 'FS1',
  SEPARATOR: '|',
  TEAM_LABELS: Object.freeze({
    [TEAMS.FFA]: 'FREE FOR ALL',
    [TEAMS.TEAM_A]: 'TEAM CYAN',
    [TEAMS.TEAM_B]: 'TEAM MAGENTA'
  })
});

export const PLAYER_CONFIG = Object.freeze({
  MAX_NAME_LENGTH: 16
});

export const PLAYER_COLORS = Object.freeze({
  [TEAMS.TEAM_A]: '#00E5FF',
  [TEAMS.TEAM_B]: '#FF3B9A',
  ffaPalette: ['#00E5FF', '#B84DFF', '#28FFA8', '#FFC845']
});

export const ROOM_STATES = Object.freeze({
  LOBBY: 'lobby',
  COUNTDOWN: 'countdown',
  PLAYING: 'playing',
  ENDED: 'ended'
});
