import { io } from 'socket.io-client';
import { SOCKET_EVENTS } from '@shared/events/socketEvents.js';

/**
 * Socket.IO client wrapper with automatic reconnection, latency monitoring,
 * and environment-aware backend URL resolution.
 *
 * In single-service Render deployment (same origin), VITE_BACKEND_URL is empty
 * and Socket.IO connects automatically to window.location.origin (HTTPS -> WSS).
 */
export class NetworkClient {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.socket = null;
    this.status = 'disconnected'; // 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'
    this.pingMs = 0;
    this.pingTimer = null;
    this.backendUrl = (import.meta.env.VITE_BACKEND_URL || '').trim();
  }

  getResolvedUrl() {
    if (this.backendUrl) return this.backendUrl;
    return undefined; // Same-origin (works with Vite dev proxy & Render production)
  }

  connect() {
    if (this.socket && (this.socket.connected || this.socket.active)) {
      return this.socket;
    }

    this._setStatus('connecting');

    this.socket = io(this.getResolvedUrl(), {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 6000,
      timeout: 12000
    });

    this.socket.on(SOCKET_EVENTS.CONNECT, () => {
      this._setStatus('connected');
      this._startPingLoop();
      this.callbacks.onConnect?.();
    });

    this.socket.on(SOCKET_EVENTS.DISCONNECT, (reason) => {
      this._stopPingLoop();
      if (reason === 'io client disconnect') {
        this._setStatus('disconnected');
      } else {
        this._setStatus('reconnecting');
      }
      this.callbacks.onDisconnect?.(reason);
    });

    this.socket.on('connect_error', (err) => {
      this._setStatus('error', err?.message || 'Unable to reach server');
      this.callbacks.onConnectError?.(err);
    });

    this.socket.io.on('reconnect_attempt', () => {
      this._setStatus('reconnecting');
    });

    this.socket.io.on('reconnect', () => {
      this._setStatus('connected');
      this.callbacks.onReconnect?.();
    });

    // Game & room events
    this.socket.on(SOCKET_EVENTS.ROOM_STATE, (data) => this.callbacks.onRoomState?.(data));
    this.socket.on(SOCKET_EVENTS.ROOM_LEFT, () => this.callbacks.onRoomLeft?.());
    this.socket.on(SOCKET_EVENTS.SERVER_ERROR, (data) => this.callbacks.onServerError?.(data?.message));
    this.socket.on(SOCKET_EVENTS.MATCH_COUNTDOWN, (data) => this.callbacks.onCountdown?.(data));
    this.socket.on(SOCKET_EVENTS.MATCH_STARTED, (data) => this.callbacks.onMatchStarted?.(data));
    this.socket.on(SOCKET_EVENTS.GAME_SNAPSHOT, (data) => this.callbacks.onSnapshot?.(data));
    this.socket.on(SOCKET_EVENTS.SHOT_FIRED, (data) => this.callbacks.onShotFired?.(data));
    this.socket.on(SOCKET_EVENTS.PLAYER_HIT, (data) => this.callbacks.onPlayerHit?.(data));
    this.socket.on(SOCKET_EVENTS.PLAYER_ELIMINATED, (data) => this.callbacks.onPlayerEliminated?.(data));
    this.socket.on(SOCKET_EVENTS.PLAYER_RESPAWNED, (data) => this.callbacks.onPlayerRespawned?.(data));
    this.socket.on(SOCKET_EVENTS.RELOAD_STARTED, (data) => this.callbacks.onReloadStarted?.(data));
    this.socket.on(SOCKET_EVENTS.RELOAD_COMPLETE, (data) => this.callbacks.onReloadComplete?.(data));
    this.socket.on(SOCKET_EVENTS.MATCH_ENDED, (data) => this.callbacks.onMatchEnded?.(data));
    this.socket.on(SOCKET_EVENTS.PLAYER_DISCONNECTED, (data) => this.callbacks.onPeerDisconnected?.(data));
    this.socket.on(SOCKET_EVENTS.PLAYER_RECONNECTED, (data) => this.callbacks.onPeerReconnected?.(data));

    return this.socket;
  }

  _setStatus(status, detail = '') {
    this.status = status;
    this.callbacks.onStatusChange?.(status, detail, this.pingMs);
  }

  _startPingLoop() {
    this._stopPingLoop();
    const doPing = () => {
      if (!this.socket || !this.socket.connected) return;
      const start = performance.now();
      this.socket.timeout(4000).emit(SOCKET_EVENTS.PING_CHECK, { clientTime: Date.now() }, (err) => {
        if (!err) {
          this.pingMs = Math.max(1, Math.round(performance.now() - start));
          this.callbacks.onPing?.(this.pingMs);
        }
      });
    };
    doPing();
    this.pingTimer = setInterval(doPing, 5000);
  }

  _stopPingLoop() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  async ensureConnected(timeoutMs = 10000) {
    this.connect();
    if (this.socket.connected) return true;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('Connection timed out. Server may be waking up or offline.'));
      }, timeoutMs);

      const onConn = () => { cleanup(); resolve(true); };
      const onErr = () => {
        // Keep waiting until timeout in case Render Free service is cold-starting
      };
      const cleanup = () => {
        clearTimeout(timer);
        this.socket.off('connect', onConn);
        this.socket.off('connect_error', onErr);
      };
      this.socket.on('connect', onConn);
      this.socket.on('connect_error', onErr);
    });
  }

  emitWithAck(event, payload = {}, timeoutMs = 8000) {
    return new Promise((resolve) => {
      if (!this.socket || !this.socket.connected) {
        resolve({ ok: false, error: 'Not connected to game server.' });
        return;
      }
      this.socket.timeout(timeoutMs).emit(event, payload, (err, response) => {
        if (err) {
          resolve({ ok: false, error: 'Server did not respond in time.' });
          return;
        }
        resolve(response || { ok: false, error: 'Unexpected server response.' });
      });
    });
  }

  createRoom(playerName, deviceType) {
    return this.emitWithAck(SOCKET_EVENTS.ROOM_CREATE, { playerName, deviceType });
  }

  joinRoom(roomCode, playerName, deviceType) {
    return this.emitWithAck(SOCKET_EVENTS.ROOM_JOIN, { roomCode, playerName, deviceType });
  }

  quickJoin(playerName, deviceType) {
    return this.emitWithAck(SOCKET_EVENTS.ROOM_QUICK_JOIN, { playerName, deviceType });
  }

  reconnectRoom(roomCode, reconnectToken) {
    return this.emitWithAck(SOCKET_EVENTS.ROOM_RECONNECT, { roomCode, reconnectToken });
  }

  leaveRoom() {
    return this.emitWithAck(SOCKET_EVENTS.ROOM_LEAVE);
  }

  setReady(ready) {
    return this.emitWithAck(SOCKET_EVENTS.PLAYER_READY, { ready });
  }

  startMatch() {
    return this.emitWithAck(SOCKET_EVENTS.MATCH_START);
  }

  sendInput(payload) {
    if (this.socket?.connected) {
      this.socket.emit(SOCKET_EVENTS.PLAYER_INPUT, payload);
    }
  }

  sendShoot(payload) {
    if (this.socket?.connected) {
      this.socket.emit(SOCKET_EVENTS.PLAYER_SHOOT, payload);
    }
  }

  sendReload() {
    if (this.socket?.connected) {
      this.socket.emit(SOCKET_EVENTS.PLAYER_RELOAD);
    }
  }

  sendDash() {
    if (this.socket?.connected) {
      this.socket.emit(SOCKET_EVENTS.PLAYER_DASH);
    }
  }

  disconnect() {
    this._stopPingLoop();
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}
