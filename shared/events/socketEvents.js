/**
 * FANTASTIC STRIKE - Socket.IO Event Contract (Camera Laser Tag v2)
 * Zero video, image, or camera frame payloads are ever transmitted.
 */

export const SOCKET_EVENTS = Object.freeze({
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  PING_CHECK: 'util:ping',
  SERVER_ERROR: 'server:error',

  // Room & Team Lifecycle (Client -> Server)
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_RECONNECT: 'room:reconnect',
  ROOM_LEAVE: 'room:leave',
  PLAYER_TEAM_SELECT: 'player:selectTeam',
  PLAYER_READY: 'player:ready',
  MATCH_START: 'match:start',
  MATCH_REMATCH: 'match:rematch',

  // Room Lifecycle (Server -> Client)
  ROOM_STATE: 'room:state',
  ROOM_LEFT: 'room:left',
  PLAYER_DISCONNECTED: 'player:disconnected',
  PLAYER_RECONNECTED: 'player:reconnected',

  // Gameplay (Client -> Server)
  PLAYER_SHOOT: 'game:shoot',
  PLAYER_RELOAD: 'game:reload',
  PLAYER_POWERUP: 'game:powerup',

  // Gameplay (Server -> Client)
  MATCH_COUNTDOWN: 'match:countdown',
  MATCH_STARTED: 'match:started',
  MATCH_STATE: 'match:state',
  SHOT_RESULT: 'game:shotResult',
  PLAYER_HIT: 'game:playerHit',
  PLAYER_ELIMINATED: 'game:playerEliminated',
  PLAYER_RESPAWNED: 'game:playerRespawned',
  POWERUP_EFFECT: 'game:powerupEffect',
  RELOAD_STARTED: 'game:reloadStarted',
  RELOAD_COMPLETE: 'game:reloadComplete',
  MATCH_ENDED: 'match:ended'
});
