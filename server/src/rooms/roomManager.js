import crypto from 'node:crypto';
import {
  GAME_MODES,
  MATCH_CONFIG,
  ROOM_CONFIG,
  ROOM_STATES,
  TEAMS
} from '../../../shared/constants/gameConstants.js';
import {
  createPlayerState,
  reassignPlayerTeam,
  resetPlayerForMatch,
  serializePlayerPublic
} from '../players/playerFactory.js';

export class RoomManager {
  constructor() {
    this.rooms = new Map(); // code -> room
    this.socketToRoom = new Map(); // socketId -> { code, playerId }
  }

  getMaxPlayers(mode) {
    return mode === GAME_MODES.TEAMS
      ? ROOM_CONFIG.TEAMS_MAX_PLAYERS
      : ROOM_CONFIG.FFA_MAX_PLAYERS;
  }

  getScoreLimit(mode) {
    return mode === GAME_MODES.TEAMS
      ? MATCH_CONFIG.TEAM_SCORE_LIMIT
      : MATCH_CONFIG.FFA_SCORE_LIMIT;
  }

  generateRoomCode() {
    const alphabet = ROOM_CONFIG.CODE_ALPHABET;
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      const bytes = crypto.randomBytes(ROOM_CONFIG.CODE_LENGTH);
      for (let i = 0; i < ROOM_CONFIG.CODE_LENGTH; i++) {
        code += alphabet[bytes[i] % alphabet.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Unable to generate unique room code.');
  }

  getNextSlotIndex(room) {
    const max = this.getMaxPlayers(room.mode);
    const used = new Set(room.players.map((p) => p.slotIndex));
    for (let i = 0; i < max; i++) {
      if (!used.has(i)) return i;
    }
    return room.players.length;
  }

  pickInitialTeam(room) {
    if (room.mode === GAME_MODES.FFA) return TEAMS.FFA;
    const countA = room.players.filter((p) => p.teamId === TEAMS.TEAM_A).length;
    const countB = room.players.filter((p) => p.teamId === TEAMS.TEAM_B).length;
    return countA <= countB ? TEAMS.TEAM_A : TEAMS.TEAM_B;
  }

  createRoom({ socketId, playerName, mode = GAME_MODES.FFA }) {
    if (this.rooms.size >= ROOM_CONFIG.MAX_ROOMS) {
      return { error: 'Server room capacity reached. Please try again shortly.' };
    }

    this.leaveRoomBySocket(socketId);

    const code = this.generateRoomCode();
    const validMode = mode === GAME_MODES.TEAMS ? GAME_MODES.TEAMS : GAME_MODES.FFA;
    const initialTeam = validMode === GAME_MODES.TEAMS ? TEAMS.TEAM_A : TEAMS.FFA;

    const host = createPlayerState({
      socketId,
      name: playerName,
      slotIndex: 0,
      roomCode: code,
      mode: validMode,
      teamId: initialTeam,
      isHost: true
    });

    const room = {
      code,
      mode: validMode,
      state: ROOM_STATES.LOBBY,
      hostId: host.id,
      players: [host],
      createdAt: Date.now(),
      countdownEndsAt: 0,
      matchEndsAt: 0,
      matchStartedAt: 0,
      lastCountdownSecond: null,
      results: null
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, { code, playerId: host.id });
    return { room, player: host };
  }

  joinRoom({ code, socketId, playerName }) {
    const room = this.rooms.get(code);
    if (!room) {
      return { error: `Room "${code}" not found. Check the code and try again.` };
    }
    if (room.state !== ROOM_STATES.LOBBY && room.state !== ROOM_STATES.ENDED) {
      return { error: 'Match already in progress in that room.' };
    }

    const maxPlayers = this.getMaxPlayers(room.mode);
    if (room.players.length >= maxPlayers) {
      return { error: `Room "${code}" is full (${maxPlayers} players max).` };
    }

    this.leaveRoomBySocket(socketId);

    const slotIndex = this.getNextSlotIndex(room);
    const teamId = this.pickInitialTeam(room);
    const player = createPlayerState({
      socketId,
      name: playerName,
      slotIndex,
      roomCode: code,
      mode: room.mode,
      teamId,
      isHost: false
    });

    room.players.push(player);
    this.socketToRoom.set(socketId, { code, playerId: player.id });
    return { room, player };
  }

  switchTeam(room, player, targetTeamId) {
    if (room.mode !== GAME_MODES.TEAMS) {
      return { error: 'Team switching is only available in Team Mode.' };
    }
    if (room.state !== ROOM_STATES.LOBBY && room.state !== ROOM_STATES.ENDED) {
      return { error: 'Cannot switch teams during an active match.' };
    }
    if (targetTeamId !== TEAMS.TEAM_A && targetTeamId !== TEAMS.TEAM_B) {
      return { error: 'Invalid team selected.' };
    }
    if (player.teamId === targetTeamId) {
      return { ok: true };
    }
    const targetCount = room.players.filter((p) => p.teamId === targetTeamId).length;
    if (targetCount >= ROOM_CONFIG.MAX_PER_TEAM) {
      return { error: `That team already has ${ROOM_CONFIG.MAX_PER_TEAM} players.` };
    }

    reassignPlayerTeam(player, room.code, room.mode, targetTeamId);
    return { ok: true };
  }

  reconnectPlayer({ code, reconnectToken, socketId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Room no longer exists.' };

    const player = room.players.find((p) => p.reconnectToken === reconnectToken);
    if (!player) return { error: 'Reconnect session expired or invalid.' };

    if (player.socketId && player.socketId !== socketId) {
      this.socketToRoom.delete(player.socketId);
    }

    player.socketId = socketId;
    player.connected = true;
    player.disconnectedAt = null;
    this.socketToRoom.set(socketId, { code, playerId: player.id });
    return { room, player };
  }

  getRoomBySocket(socketId) {
    const ref = this.socketToRoom.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.code);
    if (!room) {
      this.socketToRoom.delete(socketId);
      return null;
    }
    const player = room.players.find((p) => p.id === ref.playerId);
    if (!player) {
      this.socketToRoom.delete(socketId);
      return null;
    }
    return { room, player };
  }

  getAllRooms() {
    return this.rooms.values();
  }

  leaveRoomBySocket(socketId) {
    const info = this.getRoomBySocket(socketId);
    if (!info) return null;
    const { room, player } = info;
    this.socketToRoom.delete(socketId);
    room.players = room.players.filter((p) => p.id !== player.id);

    const roomDeleted = this._handleRoomAfterDeparture(room, player.id);
    return { room: roomDeleted ? null : room, player, code: room.code, roomDeleted };
  }

  markDisconnected(socketId) {
    const info = this.getRoomBySocket(socketId);
    if (!info) return null;
    const { room, player } = info;
    this.socketToRoom.delete(socketId);

    if (room.state === ROOM_STATES.LOBBY || room.state === ROOM_STATES.ENDED) {
      room.players = room.players.filter((p) => p.id !== player.id);
      const roomDeleted = this._handleRoomAfterDeparture(room, player.id);
      return { room: roomDeleted ? null : room, player, code: room.code, removed: true, roomDeleted };
    }

    player.connected = false;
    player.disconnectedAt = Date.now();
    if (room.hostId === player.id) {
      const replacement = room.players.find((p) => p.connected);
      if (replacement) this._assignHost(room, replacement);
    }

    return { room, player, code: room.code, removed: false, roomDeleted: false };
  }

  pruneExpiredDisconnects(now = Date.now()) {
    const updatedRooms = [];
    for (const room of Array.from(this.rooms.values())) {
      const expired = room.players.filter(
        (p) => !p.connected && p.disconnectedAt && now - p.disconnectedAt > ROOM_CONFIG.DISCONNECT_GRACE_MS
      );
      if (expired.length === 0) continue;

      for (const p of expired) {
        room.players = room.players.filter((x) => x.id !== p.id);
        this._handleRoomAfterDeparture(room, p.id);
      }
      if (this.rooms.has(room.code)) updatedRooms.push(room);
    }
    return updatedRooms;
  }

  _assignHost(room, newHost) {
    for (const p of room.players) {
      p.isHost = p.id === newHost.id;
    }
    newHost.ready = true;
    room.hostId = newHost.id;
  }

  _handleRoomAfterDeparture(room, departedPlayerId) {
    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return true;
    }
    if (room.hostId === departedPlayerId) {
      const nextHost = room.players.find((p) => p.connected) || room.players[0];
      if (nextHost) this._assignHost(room, nextHost);
    }
    return false;
  }

  prepareMatchStart(room) {
    room.state = ROOM_STATES.COUNTDOWN;
    room.results = null;
    const now = Date.now();
    room.countdownEndsAt = now + MATCH_CONFIG.COUNTDOWN_SECONDS * 1000;
    room.lastCountdownSecond = MATCH_CONFIG.COUNTDOWN_SECONDS;
    room.matchEndsAt = 0;
    room.matchStartedAt = 0;

    for (const p of room.players) {
      resetPlayerForMatch(p);
    }
  }

  computeTeamScores(room) {
    if (room.mode !== GAME_MODES.TEAMS) return null;
    return {
      [TEAMS.TEAM_A]: room.players
        .filter((p) => p.teamId === TEAMS.TEAM_A)
        .reduce((sum, p) => sum + p.eliminations, 0),
      [TEAMS.TEAM_B]: room.players
        .filter((p) => p.teamId === TEAMS.TEAM_B)
        .reduce((sum, p) => sum + p.eliminations, 0)
    };
  }

  serializeRoomState(room, now = Date.now()) {
    const timeRemaining =
      room.state === ROOM_STATES.PLAYING
        ? Math.max(0, Number(((room.matchEndsAt - now) / 1000).toFixed(1)))
        : room.state === ROOM_STATES.COUNTDOWN
          ? MATCH_CONFIG.DURATION_SECONDS
          : 0;

    return {
      code: room.code,
      mode: room.mode,
      state: room.state,
      hostId: room.hostId,
      minPlayers: ROOM_CONFIG.MIN_PLAYERS,
      maxPlayers: this.getMaxPlayers(room.mode),
      maxPerTeam: ROOM_CONFIG.MAX_PER_TEAM,
      scoreLimit: this.getScoreLimit(room.mode),
      durationSeconds: MATCH_CONFIG.DURATION_SECONDS,
      timeRemaining,
      teamScores: this.computeTeamScores(room),
      players: room.players.map((p) => serializePlayerPublic(p, now)),
      results: room.results
    };
  }

  getStats() {
    let activePlayers = 0;
    for (const room of this.rooms.values()) {
      activePlayers += room.players.filter((p) => p.connected).length;
    }
    return { activeRooms: this.rooms.size, activePlayers };
  }
}
