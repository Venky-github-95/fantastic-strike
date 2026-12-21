import {
  GAME_MODES,
  MATCH_CONFIG,
  ROOM_STATES,
  TEAMS,
  WEAPON_CONFIG
} from '../../../shared/constants/gameConstants.js';
import { SOCKET_EVENTS } from '../../../shared/events/socketEvents.js';

/**
 * Authoritative Camera Laser-Tag Match Engine.
 * NEVER receives or stores camera frames, images, or video.
 * Validates:
 * - Room membership & active match
 * - Duplicate/stale shotId rejection
 * - Fire cooldown, alive state, reload state, ammo count
 * - Marker integrity (protocol, room code, marker ID, checksum)
 * - Friendly-fire rejection (Team Mode)
 * - Unregistered / unknown / disconnected / shielded target rejection
 * - Occlusion-blocked shot rejection
 */
export class MatchEngine {
  constructor(io, roomManager, databaseRepository) {
    this.io = io;
    this.roomManager = roomManager;
    this.db = databaseRepository;
    this.interval = null;
  }

  start() {
    if (this.interval) return;
    this.interval = setInterval(() => this.tick(), 250);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  tick() {
    const now = Date.now();

    // Prune expired disconnected players
    const prunedRooms = this.roomManager.pruneExpiredDisconnects(now);
    for (const room of prunedRooms) {
      this.emitMatchState(room, now);
      if (room.state === ROOM_STATES.PLAYING && room.players.filter((p) => p.connected).length < 1) {
        this.endMatch(room, 'empty');
      }
    }

    for (const room of this.roomManager.getAllRooms()) {
      if (room.state === ROOM_STATES.COUNTDOWN) {
        const remainingMs = room.countdownEndsAt - now;
        const sec = Math.max(0, Math.ceil(remainingMs / 1000));
        if (sec !== room.lastCountdownSecond && sec > 0) {
          room.lastCountdownSecond = sec;
          this.io.to(room.code).emit(SOCKET_EVENTS.MATCH_COUNTDOWN, { seconds: sec });
        }
        if (remainingMs <= 0) {
          room.state = ROOM_STATES.PLAYING;
          room.matchStartedAt = now;
          room.matchEndsAt = now + MATCH_CONFIG.DURATION_SECONDS * 1000;
          this.io.to(room.code).emit(SOCKET_EVENTS.ROOM_STATE, this.roomManager.serializeRoomState(room, now));
          this.io.to(room.code).emit(SOCKET_EVENTS.MATCH_STARTED, {
            mode: room.mode,
            endsAt: room.matchEndsAt,
            durationSeconds: MATCH_CONFIG.DURATION_SECONDS,
            scoreLimit: this.roomManager.getScoreLimit(room.mode)
          });
        }
        continue;
      }

      if (room.state !== ROOM_STATES.PLAYING) continue;

      let stateDirty = false;

      for (const p of room.players) {
        if (!p.alive && now >= p.respawnAt) {
          p.alive = true;
          p.health = MATCH_CONFIG.MAX_HEALTH;
          p.ammo = WEAPON_CONFIG.MAX_AMMO;
          p.reloading = false;
          p.reloadEndsAt = 0;
          p.spawnProtectedUntil = now + MATCH_CONFIG.SPAWN_PROTECTION_SECONDS * 1000;
          stateDirty = true;

          this.io.to(room.code).emit(SOCKET_EVENTS.PLAYER_RESPAWNED, {
            playerId: p.id,
            name: p.name,
            teamId: p.teamId,
            spawnProtectedUntil: p.spawnProtectedUntil
          });
        }

        if (p.reloading && now >= p.reloadEndsAt) {
          p.reloading = false;
          p.ammo = WEAPON_CONFIG.MAX_AMMO;
          p.reloadEndsAt = 0;
          stateDirty = true;

          if (p.socketId) {
            this.io.to(p.socketId).emit(SOCKET_EVENTS.RELOAD_COMPLETE, { ammo: p.ammo });
          }
        }
      }

      if (stateDirty) {
        this.emitMatchState(room, now);
      }

      if (now >= room.matchEndsAt) {
        this.endMatch(room, 'time_limit');
      }
    }
  }

  emitMatchState(room, now = Date.now()) {
    this.io.to(room.code).emit(SOCKET_EVENTS.MATCH_STATE, this.roomManager.serializeRoomState(room, now));
  }

  handleReload(room, player) {
    if (room.state !== ROOM_STATES.PLAYING) return { ok: false, reason: 'match_not_active' };
    if (!player.alive) return { ok: false, reason: 'player_eliminated' };
    if (player.reloading) return { ok: false, reason: 'already_reloading' };
    if (player.ammo >= WEAPON_CONFIG.MAX_AMMO) return { ok: false, reason: 'magazine_full' };

    const now = Date.now();
    player.reloading = true;
    player.reloadEndsAt = now + WEAPON_CONFIG.RELOAD_DURATION_MS;

    if (player.socketId) {
      this.io.to(player.socketId).emit(SOCKET_EVENTS.RELOAD_STARTED, {
        durationMs: WEAPON_CONFIG.RELOAD_DURATION_MS
      });
    }
    this.emitMatchState(room, now);
    return { ok: true };
  }

  _recordShotId(player, shotId) {
    player.recentShotIds.push(shotId);
    if (player.recentShotIds.length > MATCH_CONFIG.RECENT_SHOT_CACHE_SIZE) {
      player.recentShotIds.shift();
    }
  }

  handleShoot(room, shooter, request) {
    const now = Date.now();
    const reject = (reason, extra = {}) => {
      shooter.rejectedShots += 1;
      const result = {
        ok: false,
        shotId: request.shotId,
        hit: false,
        reason,
        ammo: shooter.ammo,
        ...extra
      };
      if (shooter.socketId) {
        this.io.to(shooter.socketId).emit(SOCKET_EVENTS.SHOT_RESULT, result);
      }
      return result;
    };

    if (room.state !== ROOM_STATES.PLAYING) return reject('match_not_active');
    if (!shooter.alive) return reject('shooter_eliminated');
    if (shooter.reloading) return reject('reloading');

    // Duplicate shot check
    if (shooter.recentShotIds.includes(request.shotId)) {
      return reject('duplicate_shot');
    }

    // Stale shot check
    if (Math.abs(now - request.clientTimestamp) > MATCH_CONFIG.SHOT_WINDOW_MAX_STALE_MS) {
      // Allow slight clock skew on mobile phones when timestamp is far off? No — reject extreme stale replays!
      if (request.clientTimestamp < now - MATCH_CONFIG.SHOT_WINDOW_MAX_STALE_MS) {
        return reject('stale_shot');
      }
    }

    // Fire cooldown check
    if (now - shooter.lastShotAt < WEAPON_CONFIG.FIRE_COOLDOWN_MS - 30) {
      return reject('cooldown_active');
    }

    // Ammo check
    if (shooter.ammo <= 0) {
      this.handleReload(room, shooter);
      return reject('empty_ammo');
    }

    // Accept firing event and consume ammo
    this._recordShotId(shooter, request.shotId);
    shooter.lastShotAt = now;
    shooter.ammo -= 1;
    shooter.shotsFired += 1;

    // No target locked -> miss shot (ammo still consumed)
    if (!request.hasTarget) {
      const res = { ok: true, shotId: request.shotId, hit: false, reason: 'no_target', ammo: shooter.ammo };
      this.io.to(shooter.socketId).emit(SOCKET_EVENTS.SHOT_RESULT, res);
      if (shooter.ammo <= 0) this.handleReload(room, shooter);
      return res;
    }

    // Occlusion check reported by camera depth safeguard
    if (request.occlusionBlocked) {
      return reject('occlusion_blocked', { ok: false });
    }

    let target = null;
    if (request.targetMode === 'direct') {
      // No-QR direct person-detection mode: match closest eligible opponent in room
      if (request.directTargetPlayerId === 'auto_opponent') {
        target = room.players.find(
          (p) => p.id !== shooter.id &&
            p.connected &&
            p.alive &&
            (room.mode !== GAME_MODES.TEAMS || p.teamId !== shooter.teamId)
        ) || null;
      } else {
        target = room.players.find((p) => p.id === request.directTargetPlayerId) || null;
      }
      if (!target) {
        return reject('unregistered_target', { ok: false });
      }
    } else {
      // Strict Marker Mode: validate marker integrity & room ownership
      if (!request.marker || !request.marker.valid) {
        return reject('invalid_marker', { ok: false });
      }

      // Must match THIS exact room code
      if (request.marker.roomCode !== room.code) {
        return reject('wrong_room_marker', { ok: false });
      }

      // Target must be a registered player in this room
      target = room.players.find((p) => p.markerId === request.marker.markerId);
      if (!target) {
        return reject('unregistered_target', { ok: false });
      }

      // Team on marker must match authoritative server assignment
      if (target.teamId !== request.marker.teamId) {
        return reject('marker_team_mismatch', { ok: false });
      }
    }

    // Self-shot rejection
    if (target.id === shooter.id) {
      return reject('self_shot', { ok: false });
    }

    // Friendly-fire rejection (Team Mode)
    if (room.mode === GAME_MODES.TEAMS && shooter.teamId === target.teamId) {
      return reject('friendly_fire', { ok: false, targetId: target.id });
    }

    if (!target.connected) return reject('target_disconnected');
    if (!target.alive) return reject('target_already_eliminated');
    if (target.spawnProtectedUntil > now) return reject('target_shielded');

    // VALID ENEMY HIT! (Head zone deals bonus critical damage!)
    const isCrit = request.hitZone === 'head';
    const damage = isCrit ? MATCH_CONFIG.HIT_DAMAGE + 15 : MATCH_CONFIG.HIT_DAMAGE;
    shooter.hits += 1;
    shooter.score += isCrit ? MATCH_CONFIG.POINTS_PER_HIT + 10 : MATCH_CONFIG.POINTS_PER_HIT;
    target.health = Math.max(0, target.health - damage);

    const eliminated = target.health <= 0;

    const shotResult = {
      ok: true,
      shotId: request.shotId,
      hit: true,
      crit: isCrit,
      eliminated,
      damage,
      targetId: target.id,
      targetName: target.name,
      targetTeamId: target.teamId,
      targetHealth: target.health,
      ammo: shooter.ammo,
      shooterScore: shooter.score
    };
    this.io.to(shooter.socketId).emit(SOCKET_EVENTS.SHOT_RESULT, shotResult);

    this.io.to(room.code).emit(SOCKET_EVENTS.PLAYER_HIT, {
      shooterId: shooter.id,
      shooterName: shooter.name,
      shooterTeamId: shooter.teamId,
      targetId: target.id,
      targetName: target.name,
      targetTeamId: target.teamId,
      damage,
      crit: isCrit,
      targetHealth: target.health
    });

    if (eliminated) {
      target.alive = false;
      target.respawnAt = now + MATCH_CONFIG.RESPAWN_DELAY_SECONDS * 1000;
      target.deaths += 1;
      target.streak = 0;

      shooter.eliminations += 1;
      shooter.score += MATCH_CONFIG.POINTS_PER_ELIMINATION;
      shooter.streak += 1;
      if (shooter.streak > shooter.bestStreak) shooter.bestStreak = shooter.streak;

      this.io.to(room.code).emit(SOCKET_EVENTS.PLAYER_ELIMINATED, {
        shooterId: shooter.id,
        shooterName: shooter.name,
        shooterTeamId: shooter.teamId,
        targetId: target.id,
        targetName: target.name,
        targetTeamId: target.teamId,
        streak: shooter.streak,
        respawnInSeconds: MATCH_CONFIG.RESPAWN_DELAY_SECONDS
      });

      // Check victory condition
      const limit = this.roomManager.getScoreLimit(room.mode);
      if (room.mode === GAME_MODES.FFA && shooter.eliminations >= limit) {
        this.endMatch(room, 'score_limit');
        return shotResult;
      }
      if (room.mode === GAME_MODES.TEAMS) {
        const teamScores = this.roomManager.computeTeamScores(room);
        if (teamScores[TEAMS.TEAM_A] >= limit || teamScores[TEAMS.TEAM_B] >= limit) {
          this.endMatch(room, 'score_limit');
          return shotResult;
        }
      }
    }

    this.emitMatchState(room, now);

    if (shooter.ammo <= 0) {
      this.handleReload(room, shooter);
    }

    return shotResult;
  }

  async endMatch(room, reason = 'time_limit') {
    if (room.state === ROOM_STATES.ENDED) return;
    room.state = ROOM_STATES.ENDED;

    const teamScores = this.roomManager.computeTeamScores(room);
    const rankings = [...room.players]
      .sort((a, b) => {
        if (b.eliminations !== a.eliminations) return b.eliminations - a.eliminations;
        if (b.score !== a.score) return b.score - a.score;
        return a.deaths - b.deaths;
      })
      .map((p, index) => ({
        rank: index + 1,
        id: p.id,
        name: p.name,
        teamId: p.teamId,
        colorHex: p.colorHex,
        score: p.score,
        eliminations: p.eliminations,
        deaths: p.deaths,
        hits: p.hits,
        shotsFired: p.shotsFired,
        accuracy: p.shotsFired > 0 ? Math.round((p.hits / p.shotsFired) * 100) : 0,
        bestStreak: p.bestStreak
      }));

    let winnerId = null;
    let winnerName = 'DRAW';
    let winningTeamId = null;
    let isDraw = false;

    if (room.mode === GAME_MODES.TEAMS && teamScores) {
      const a = teamScores[TEAMS.TEAM_A];
      const b = teamScores[TEAMS.TEAM_B];
      if (a > b) {
        winningTeamId = TEAMS.TEAM_A;
        winnerName = 'TEAM CYAN';
      } else if (b > a) {
        winningTeamId = TEAMS.TEAM_B;
        winnerName = 'TEAM MAGENTA';
      } else {
        isDraw = true;
      }
    } else if (rankings.length > 0) {
      const topElims = rankings[0].eliminations;
      const topScore = rankings[0].score;
      const tied = rankings.filter((r) => r.eliminations === topElims && r.score === topScore);
      if (tied.length > 1) {
        isDraw = true;
      } else {
        winnerId = rankings[0].id;
        winnerName = rankings[0].name;
      }
    }

    room.results = {
      mode: room.mode,
      reason,
      isDraw,
      winnerId,
      winningTeamId,
      winnerName,
      teamScores,
      durationSeconds: room.matchStartedAt
        ? Math.max(1, Math.round((Date.now() - room.matchStartedAt) / 1000))
        : 0,
      rankings,
      endedAt: Date.now()
    };

    for (const p of room.players) {
      p.ready = p.isHost;
    }

    // Future MongoDB hook (no-op in Phase 1)
    await this.db.saveMatchResult({
      roomCode: room.code,
      ...room.results
    });

    this.io.to(room.code).emit(SOCKET_EVENTS.MATCH_ENDED, room.results);
    this.io.to(room.code).emit(SOCKET_EVENTS.ROOM_STATE, this.roomManager.serializeRoomState(room));
  }
}
