import { GAME_MODES, ROOM_STATES, TEAMS } from '../../../shared/constants/gameConstants.js';
import { SOCKET_EVENTS } from '../../../shared/events/socketEvents.js';
import {
  isValidGameMode,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizePlayerName,
  validateShootRequest
} from '../../../shared/validation/validators.js';

export function registerSocketHandlers(io, socket, roomManager, matchEngine, rateLimiter) {
  const sendError = (message, ack) => {
    const err = { ok: false, error: message };
    if (typeof ack === 'function') ack(err);
    else socket.emit(SOCKET_EVENTS.SERVER_ERROR, { message });
  };

  const emitRoomState = (room) => {
    if (!room) return;
    io.to(room.code).emit(SOCKET_EVENTS.ROOM_STATE, roomManager.serializeRoomState(room));
  };

  socket.on(SOCKET_EVENTS.PING_CHECK, (payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'ping', 12, 5000)) return;
    if (typeof ack === 'function') {
      ack({ serverTime: Date.now(), clientTime: payload?.clientTime ?? Date.now() });
    }
  });

  // Create room (FFA 2–4 or Teams up to 6)
  socket.on(SOCKET_EVENTS.ROOM_CREATE, (payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'room:create', 8, 10000)) {
      return sendError('Too many requests. Please wait a moment.', ack);
    }

    const mode = isValidGameMode(payload?.mode) ? payload.mode : GAME_MODES.FFA;
    const playerName = sanitizePlayerName(payload?.playerName);
    const result = roomManager.createRoom({ socketId: socket.id, playerName, mode });

    if (result.error) return sendError(result.error, ack);

    socket.join(result.room.code);
    emitRoomState(result.room);

    if (typeof ack === 'function') {
      ack({
        ok: true,
        roomCode: result.room.code,
        playerId: result.player.id,
        markerId: result.player.markerId,
        markerPayload: result.player.markerPayload,
        teamId: result.player.teamId,
        reconnectToken: result.player.reconnectToken,
        room: roomManager.serializeRoomState(result.room)
      });
    }
  });

  // Join room by code
  socket.on(SOCKET_EVENTS.ROOM_JOIN, (payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'room:join', 15, 10000)) {
      return sendError('Too many join attempts. Please wait a moment.', ack);
    }

    const code = normalizeRoomCode(payload?.roomCode);
    if (!isValidRoomCode(code)) {
      return sendError('Enter a valid 6-character room code.', ack);
    }

    const playerName = sanitizePlayerName(payload?.playerName);
    const result = roomManager.joinRoom({ code, socketId: socket.id, playerName });

    if (result.error) return sendError(result.error, ack);

    socket.join(result.room.code);
    emitRoomState(result.room);

    if (typeof ack === 'function') {
      ack({
        ok: true,
        roomCode: result.room.code,
        playerId: result.player.id,
        markerId: result.player.markerId,
        markerPayload: result.player.markerPayload,
        teamId: result.player.teamId,
        reconnectToken: result.player.reconnectToken,
        room: roomManager.serializeRoomState(result.room)
      });
    }
  });

  // Reconnect into existing slot
  socket.on(SOCKET_EVENTS.ROOM_RECONNECT, (payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'room:reconnect', 10, 10000)) {
      return sendError('Too many reconnect attempts.', ack);
    }
    const code = normalizeRoomCode(payload?.roomCode);
    const token = typeof payload?.reconnectToken === 'string' ? payload.reconnectToken : '';
    if (!isValidRoomCode(code) || token.length < 16) {
      return sendError('Invalid reconnect session.', ack);
    }

    const result = roomManager.reconnectPlayer({ code, reconnectToken: token, socketId: socket.id });
    if (result.error) return sendError(result.error, ack);

    socket.join(result.room.code);
    io.to(result.room.code).emit(SOCKET_EVENTS.PLAYER_RECONNECTED, {
      playerId: result.player.id,
      name: result.player.name
    });
    emitRoomState(result.room);

    if (typeof ack === 'function') {
      ack({
        ok: true,
        roomCode: result.room.code,
        playerId: result.player.id,
        markerId: result.player.markerId,
        markerPayload: result.player.markerPayload,
        teamId: result.player.teamId,
        reconnectToken: result.player.reconnectToken,
        room: roomManager.serializeRoomState(result.room)
      });
    }
  });

  // Leave room
  socket.on(SOCKET_EVENTS.ROOM_LEAVE, (_payload, ack) => {
    const info = roomManager.leaveRoomBySocket(socket.id);
    if (info) {
      socket.leave(info.code);
      if (info.room) emitRoomState(info.room);
    }
    socket.emit(SOCKET_EVENTS.ROOM_LEFT);
    if (typeof ack === 'function') ack({ ok: true });
  });

  // Switch team in lobby (Team Mode only)
  socket.on(SOCKET_EVENTS.PLAYER_TEAM_SELECT, (payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'player:team', 12, 5000)) return;
    const info = roomManager.getRoomBySocket(socket.id);
    if (!info) return sendError('Not in a room.', ack);

    const res = roomManager.switchTeam(info.room, info.player, payload?.teamId);
    if (res.error) return sendError(res.error, ack);

    emitRoomState(info.room);
    if (typeof ack === 'function') {
      ack({
        ok: true,
        teamId: info.player.teamId,
        markerPayload: info.player.markerPayload
      });
    }
  });

  // Ready toggle
  socket.on(SOCKET_EVENTS.PLAYER_READY, (payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'player:ready', 12, 5000)) return;
    const info = roomManager.getRoomBySocket(socket.id);
    if (!info) return sendError('Not in a room.', ack);

    const { room, player } = info;
    if (room.state !== ROOM_STATES.LOBBY && room.state !== ROOM_STATES.ENDED) {
      return sendError('Cannot change ready status during match.', ack);
    }
    player.ready = Boolean(payload?.ready);
    emitRoomState(room);
    if (typeof ack === 'function') ack({ ok: true, ready: player.ready });
  });

  // Host starts match / rematch
  const startMatchHandler = (_payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'match:start', 6, 5000)) return;
    const info = roomManager.getRoomBySocket(socket.id);
    if (!info) return sendError('Not in a room.', ack);

    const { room, player } = info;
    if (room.hostId !== player.id) {
      return sendError('Only the host can start the match.', ack);
    }
    if (room.state !== ROOM_STATES.LOBBY && room.state !== ROOM_STATES.ENDED) {
      return sendError('Match is already running.', ack);
    }

    const connected = room.players.filter((p) => p.connected);
    if (connected.length < 2) {
      return sendError('At least 2 players are required to start.', ack);
    }
    if (!connected.every((p) => p.isHost || p.ready)) {
      return sendError('All connected players must be Ready.', ack);
    }

    if (room.mode === GAME_MODES.TEAMS) {
      const a = connected.filter((p) => p.teamId === TEAMS.TEAM_A).length;
      const b = connected.filter((p) => p.teamId === TEAMS.TEAM_B).length;
      if (a === 0 || b === 0) {
        return sendError('Both Team Cyan and Team Magenta need at least 1 player.', ack);
      }
    }

    roomManager.prepareMatchStart(room);
    emitRoomState(room);
    io.to(room.code).emit(SOCKET_EVENTS.MATCH_COUNTDOWN, { seconds: room.lastCountdownSecond });
    if (typeof ack === 'function') ack({ ok: true });
  };

  socket.on(SOCKET_EVENTS.MATCH_START, startMatchHandler);
  socket.on(SOCKET_EVENTS.MATCH_REMATCH, startMatchHandler);

  // Authoritative camera-tag shot event (NO camera frames/images/video allowed!)
  socket.on(SOCKET_EVENTS.PLAYER_SHOOT, (payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'game:shoot', 10, 1500)) {
      return sendError('Rate limit exceeded for shooting.', ack);
    }
    const info = roomManager.getRoomBySocket(socket.id);
    if (!info) return sendError('Not in a room.', ack);

    const valid = validateShootRequest(payload);
    if (!valid.valid) {
      return sendError(valid.reason, ack);
    }

    const result = matchEngine.handleShoot(info.room, info.player, valid);
    if (typeof ack === 'function') ack(result);
  });

  // Reload
  socket.on(SOCKET_EVENTS.PLAYER_RELOAD, (_payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'game:reload', 6, 2000)) return;
    const info = roomManager.getRoomBySocket(socket.id);
    if (!info) return sendError('Not in a room.', ack);

    const res = matchEngine.handleReload(info.room, info.player);
    if (typeof ack === 'function') ack(res);
  });

  // Tactical power-up (coolant = instant reload, flash = EMP flash to opponents)
  socket.on(SOCKET_EVENTS.PLAYER_POWERUP, (payload, ack) => {
    if (!rateLimiter.allow(socket.id, 'game:powerup', 4, 8000)) {
      return sendError('Power-up cooling down.', ack);
    }
    const info = roomManager.getRoomBySocket(socket.id);
    if (!info) return sendError('Not in a room.', ack);
    const { room, player } = info;
    if (room.state !== ROOM_STATES.PLAYING || !player.alive) {
      return sendError('Cannot use power-up now.', ack);
    }
    const type = payload?.type === 'flash' ? 'flash' : 'coolant';
    if (type === 'coolant') {
      player.reloading = false;
      player.reloadEndsAt = 0;
      player.ammo = player.maxAmmo;
      matchEngine.emitMatchState(room);
      if (typeof ack === 'function') ack({ ok: true, type, ammo: player.ammo });
    } else {
      io.to(room.code).emit(SOCKET_EVENTS.POWERUP_EFFECT, {
        type: 'flash',
        sourceId: player.id,
        sourceName: player.name,
        sourceTeamId: player.teamId
      });
      if (typeof ack === 'function') ack({ ok: true, type });
    }
  });

  // Disconnect
  socket.on(SOCKET_EVENTS.DISCONNECT, () => {
    rateLimiter.clearSocket(socket.id);
    const info = roomManager.markDisconnected(socket.id);
    if (!info) return;
    if (info.room) {
      if (!info.removed) {
        io.to(info.code).emit(SOCKET_EVENTS.PLAYER_DISCONNECTED, {
          playerId: info.player.id,
          name: info.player.name
        });
      }
      emitRoomState(info.room);
    }
  });
}
