import './styles/main.css';
import { AudioManager } from './audio/audioManager.js';
import { GameEngine } from './game/gameEngine.js';
import { HudController } from './game/hudController.js';
import { MenuController } from './ui/menuController.js';
import { NetworkClient } from './multiplayer/networkClient.js';
import {
  loadReconnectSession,
  loadSettings,
  saveReconnectSession,
  saveSettings
} from './utils/storage.js';
import { getDeviceType, getRecommendedGraphics } from './utils/device.js';
import { sanitizePlayerName, normalizeRoomCode, isValidRoomCode } from '@shared/validation/validators.js';
import { ROOM_STATES } from '@shared/constants/gameConstants.js';

// Load settings (auto-pick optimal mobile graphics on first visit)
let settings = loadSettings();
if (!localStorage.getItem('fantastic_strike_settings')) {
  settings.graphics = getRecommendedGraphics();
  saveSettings(settings);
}

const canvas = document.getElementById('gameCanvas');
const hudContainer = document.getElementById('hudContainer');
const mobileControlsContainer = document.getElementById('mobileControlsContainer');
const menuContainer = document.getElementById('menuContainer');

const audio = new AudioManager();
audio.configure({
  muted: settings.muted,
  volume: settings.masterVolume,
  sfxVolume: settings.sfxVolume
});

let currentRoom = null;
let localPlayerId = null;
let lastResults = null;
let deferredInstallPrompt = null;

// ---- Controllers ----

const hud = new HudController(hudContainer, {
  onPauseToggle: () => engine.togglePause(),
  onResume: () => engine.resume(),
  onToggleCamera: () => engine.toggleCameraMode(),
  onRestartPractice: () => {
    audio.playClick();
    engine.startPractice();
  },
  onResultsPrimary: () => {
    audio.playClick();
    if (engine.mode === 'practice') {
      engine.startPractice();
      return;
    }
    // Online rematch or return to lobby
    hud.hideResults();
    if (currentRoom && currentRoom.hostId === localPlayerId) {
      network.startMatch().then((res) => {
        if (!res.ok) {
          engine.enterMenu();
          menu.showLobby(currentRoom, localPlayerId);
          menu.showLobbyError(res.error || 'Waiting for players to ready up.');
        }
      });
    } else if (currentRoom) {
      engine.enterMenu();
      menu.showLobby(currentRoom, localPlayerId);
    } else {
      engine.enterMenu();
      menu.showMainMenu();
    }
  },
  onQuit: async () => {
    audio.playClick();
    if (engine.mode === 'online') {
      await network.leaveRoom();
      currentRoom = null;
      localPlayerId = null;
      saveReconnectSession(null);
    }
    engine.enterMenu();
    menu.showMainMenu();
  }
});

const network = new NetworkClient({
  onStatusChange: (status, detail, ping) => {
    menu.setConnectionStatus(status, detail, ping);
  },
  onPing: (pingMs) => {
    engine.setPing(pingMs);
    menu.setConnectionStatus('connected', '', pingMs);
  },
  onReconnect: async () => {
    const saved = loadReconnectSession();
    if (saved?.roomCode && saved?.reconnectToken) {
      menu.showToast('Reconnecting to active match...');
      const res = await network.reconnectRoom(saved.roomCode, saved.reconnectToken);
      if (res.ok) {
        currentRoom = res.room;
        localPlayerId = res.playerId;
        menu.showToast('Reconnected!');
        if (currentRoom.state === ROOM_STATES.PLAYING || currentRoom.state === ROOM_STATES.COUNTDOWN) {
          const me = currentRoom.players.find((p) => p.id === localPlayerId);
          menu.hideAllScreens();
          engine.startOnlineArena(localPlayerId, me?.colorHex || '#00f0ff');
          engine.setMatchActive(currentRoom.state === ROOM_STATES.PLAYING);
        } else {
          menu.showLobby(currentRoom, localPlayerId);
        }
      } else {
        saveReconnectSession(null);
      }
    }
  },
  onRoomState: (room) => {
    currentRoom = room;
    if (room.state === ROOM_STATES.LOBBY || room.state === ROOM_STATES.ENDED) {
      if (engine.mode === 'menu') {
        menu.updateLobby(room, localPlayerId);
      }
    } else if (room.state === ROOM_STATES.COUNTDOWN && engine.mode !== 'online') {
      const me = room.players.find((p) => p.id === localPlayerId);
      menu.hideAllScreens();
      engine.startOnlineArena(localPlayerId, me?.colorHex || '#00f0ff');
    }
  },
  onCountdown: ({ seconds }) => {
    audio.playCountdown(false);
    hud.setCountdown(seconds);
  },
  onMatchStarted: () => {
    audio.playCountdown('GO');
    hud.setCountdown('GO');
    engine.setMatchActive(true);
  },
  onSnapshot: (snapshot) => {
    engine.applySnapshot(snapshot);
  },
  onShotFired: (data) => {
    engine.handleRemoteShot(data);
  },
  onPlayerHit: (data) => {
    engine.handlePlayerHit(data);
  },
  onPlayerEliminated: (data) => {
    engine.handlePlayerEliminated(data);
  },
  onPlayerRespawned: (data) => {
    engine.handlePlayerRespawned(data);
  },
  onReloadComplete: () => {
    audio.playReload(true);
  },
  onMatchEnded: (results) => {
    lastResults = results;
    engine.setMatchActive(false);
    engine.desktopControls.releasePointerLock();
    engine.mobileControls.setEnabled(false);
    const won = results.winnerId === localPlayerId;
    audio.playMatchEnd(won || results.isDraw);
    hud.showOnlineResults(results, localPlayerId, currentRoom?.hostId === localPlayerId);
  },
  onPeerDisconnected: ({ name }) => {
    menu.showToast(`${name} disconnected (waiting to reconnect)`);
  },
  onPeerReconnected: ({ name }) => {
    menu.showToast(`${name} reconnected!`);
  },
  onServerError: (msg) => {
    if (msg) menu.showToast(msg, true);
  }
});

const engine = new GameEngine({
  canvas,
  mobileControlsEl: mobileControlsContainer,
  hud,
  audio,
  settings,
  callbacks: {
    onSendInput: (payload) => network.sendInput(payload),
    onShoot: (payload) => network.sendShoot(payload),
    onReload: () => network.sendReload(),
    onDash: () => network.sendDash(),
    onCameraModeChange: (mode) => {
      settings.cameraMode = mode;
      saveSettings(settings);
      menu.syncSettingsUI(settings);
    }
  }
});

const menu = new MenuController(menuContainer, settings, {
  onNameChange: (raw) => {
    settings.playerName = sanitizePlayerName(raw);
    saveSettings(settings);
  },
  onSettingsChange: (updated) => {
    settings = { ...updated };
    saveSettings(settings);
    engine.applySettings(settings);
  },
  onPracticeMode: () => {
    audio.playClick();
    menu.hideAllScreens();
    engine.startPractice();
  },
  onPlayOnline: async (rawName) => {
    audio.playClick();
    const name = sanitizePlayerName(rawName);
    settings.playerName = name;
    saveSettings(settings);
    if (!navigator.onLine) {
      menu.showToast('You are offline. Use Practice Mode or connect to the internet.', true);
      return;
    }
    menu.setLoading(true, 'Finding online arena...');
    try {
      await network.ensureConnected(14000);
      const res = await network.quickJoin(name, getDeviceType(settings.controlMode));
      menu.setLoading(false);
      if (!res.ok) {
        menu.showToast(res.error || 'Could not join online room.', true);
        return;
      }
      currentRoom = res.room;
      localPlayerId = res.playerId;
      saveReconnectSession({ roomCode: res.roomCode, reconnectToken: res.reconnectToken });
      menu.showLobby(currentRoom, localPlayerId);
    } catch (err) {
      menu.setLoading(false);
      menu.showToast(err.message || 'Server unavailable. Try Practice Mode.', true);
    }
  },
  onCreateRoom: async (rawName) => {
    audio.playClick();
    const name = sanitizePlayerName(rawName);
    settings.playerName = name;
    saveSettings(settings);
    if (!navigator.onLine) {
      menu.showToast('Internet required to create an online room.', true);
      return;
    }
    menu.setLoading(true, 'Creating private arena...');
    try {
      await network.ensureConnected(14000);
      const res = await network.createRoom(name, getDeviceType(settings.controlMode));
      menu.setLoading(false);
      if (!res.ok) {
        menu.showToast(res.error || 'Could not create room.', true);
        return;
      }
      currentRoom = res.room;
      localPlayerId = res.playerId;
      saveReconnectSession({ roomCode: res.roomCode, reconnectToken: res.reconnectToken });
      menu.showLobby(currentRoom, localPlayerId);
    } catch (err) {
      menu.setLoading(false);
      menu.showToast(err.message || 'Unable to reach game server.', true);
    }
  },
  onJoinRoom: async (rawCode, rawName) => {
    audio.playClick();
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      menu.showJoinError('Please enter a valid 6-character room code.');
      return;
    }
    const name = sanitizePlayerName(rawName);
    settings.playerName = name;
    saveSettings(settings);
    if (!navigator.onLine) {
      menu.showJoinError('Internet connection required to join an online room.');
      return;
    }
    menu.setLoading(true, `Joining room ${code}...`);
    try {
      await network.ensureConnected(14000);
      const res = await network.joinRoom(code, name, getDeviceType(settings.controlMode));
      menu.setLoading(false);
      if (!res.ok) {
        menu.showJoinError(res.error || 'Failed to join room.');
        return;
      }
      currentRoom = res.room;
      localPlayerId = res.playerId;
      saveReconnectSession({ roomCode: res.roomCode, reconnectToken: res.reconnectToken });
      menu.showLobby(currentRoom, localPlayerId);
    } catch (err) {
      menu.setLoading(false);
      menu.showJoinError(err.message || 'Unable to reach game server.');
    }
  },
  onToggleReady: async () => {
    audio.playClick();
    if (!currentRoom) return;
    const me = currentRoom.players.find((p) => p.id === localPlayerId);
    const res = await network.setReady(!(me?.ready));
    if (!res.ok) menu.showLobbyError(res.error || 'Failed to update ready status.');
  },
  onStartMatch: async () => {
    audio.playClick();
    const res = await network.startMatch();
    if (!res.ok) menu.showLobbyError(res.error || 'Cannot start match yet.');
  },
  onLeaveRoom: async () => {
    audio.playClick();
    await network.leaveRoom();
    currentRoom = null;
    localPlayerId = null;
    saveReconnectSession(null);
    menu.showMainMenu();
  },
  onInstallPwa: async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    menu.setInstallAvailable(false);
  }
});

// Expose subtle read-only debug handle for testing
window.__FANTASTIC_STRIKE__ = {
  getState: () => ({
    mode: engine.mode,
    roomCode: currentRoom?.code || null,
    playerId: localPlayerId,
    localPlayer: { ...engine.localPlayer },
    remotesCount: engine.remotes.size,
    connectionStatus: network.status,
    lastResults
  })
};

// Connect in background for live connection badge (fails gracefully offline)
if (navigator.onLine) {
  network.connect();
} else {
  menu.setConnectionStatus('error', 'Offline');
}

window.addEventListener('online', () => {
  menu.showToast('Back online!');
  network.connect();
});
window.addEventListener('offline', () => {
  menu.setConnectionStatus('error', 'Offline');
  menu.showToast('Offline mode active — Practice Mode still works!', true);
});

// PWA install prompt support
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  menu.setInstallAvailable(true);
});

// Register Service Worker for PWA offline shell
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
