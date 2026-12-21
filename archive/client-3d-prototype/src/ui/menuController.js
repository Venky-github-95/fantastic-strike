/**
 * Main Menu, Lobby, Join Modal, Settings Modal, Toast & Loading UI Controller.
 */

export class MenuController {
  constructor(containerEl, initialSettings, callbacks = {}) {
    this.container = containerEl;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.toastTimer = null;
    this._build();
  }

  _build() {
    this.container.innerHTML = `
      <div class="ui-overlay" id="menuOverlay">
        <!-- Top status bar -->
        <div class="top-status-bar">
          <div class="connection-pill" id="connectionPill">
            <span class="status-dot" id="statusDot"></span>
            <span id="statusText">Connecting...</span>
          </div>
          <div class="top-actions">
            <button type="button" class="pill-btn hidden" id="installPwaBtn">INSTALL APP</button>
            <button type="button" class="pill-btn" id="quickMuteBtn" aria-label="Toggle Mute">AUDIO ON</button>
          </div>
        </div>

        <!-- MAIN MENU SCREEN -->
        <section class="screen" id="mainMenuScreen">
          <div class="hero-card">
            <div class="hero-brand">
              <div class="logo-emblem" aria-hidden="true">
                <svg viewBox="0 0 64 64" width="54" height="54">
                  <polygon points="32,4 58,19 58,45 32,60 6,45 6,19" fill="none" stroke="url(#fsGrad)" stroke-width="3.5"/>
                  <path d="M18 32 L32 16 L46 32 L32 48 Z" fill="url(#fsGrad)" opacity="0.24"/>
                  <path d="M22 36 L34 19 L31 31 L42 29 L29 46 L32 34 Z" fill="#00f0ff"/>
                  <defs>
                    <linearGradient id="fsGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stop-color="#00f0ff"/>
                      <stop offset="100%" stop-color="#c84bff"/>
                    </linearGradient>
                  </defs>
                </svg>
              </div>
              <h1 class="game-logo">FANTASTIC<span>STRIKE</span></h1>
              <p class="game-tagline">CROSS-PLATFORM 3D LASER TAG ARENA</p>
              <div class="name-field">
                <label for="playerNameInput">CALLSIGN</label>
                <input
                  type="text"
                  id="playerNameInput"
                  maxlength="16"
                  placeholder="Enter player name"
                  autocomplete="off"
                />
              </div>
            </div>

            <div class="hero-actions">
              <div class="menu-buttons">
                <button type="button" class="btn btn-primary btn-lg" id="btnPlayOnline">
                  PLAY ONLINE
                </button>
                <div class="menu-btn-row">
                  <button type="button" class="btn btn-secondary" id="btnCreateRoom">CREATE ROOM</button>
                  <button type="button" class="btn btn-secondary" id="btnJoinRoom">JOIN ROOM</button>
                </div>
                <div class="menu-btn-row">
                  <button type="button" class="btn btn-accent" id="btnPracticeMode">PRACTICE MODE</button>
                  <button type="button" class="btn btn-ghost" id="btnSettings">SETTINGS</button>
                </div>
              </div>

              <div class="menu-hint">
                Desktop: WASD + Mouse + Click &bull; Mobile: Touch Joystick + Fire &bull; Practice works offline
              </div>
            </div>
          </div>
        </section>

        <!-- JOIN ROOM MODAL -->
        <section class="screen hidden" id="joinRoomModal">
          <div class="modal-panel compact-panel">
            <h2 class="modal-title neon-cyan">JOIN ROOM</h2>
            <p class="modal-subtitle">Enter the 6-character room code shared by the host.</p>
            <input
              type="text"
              id="roomCodeInput"
              class="code-input"
              maxlength="6"
              placeholder="ABC123"
              autocomplete="off"
              autocapitalize="characters"
            />
            <div class="form-error hidden" id="joinRoomError"></div>
            <div class="modal-actions row-actions">
              <button type="button" class="btn btn-primary" id="btnConfirmJoin">JOIN</button>
              <button type="button" class="btn btn-ghost" id="btnCancelJoin">BACK</button>
            </div>
          </div>
        </section>

        <!-- LOBBY SCREEN -->
        <section class="screen hidden" id="lobbyScreen">
          <div class="modal-panel lobby-panel">
            <div class="lobby-header">
              <div>
                <div class="hud-label">ROOM CODE</div>
                <div class="lobby-code-row">
                  <span class="lobby-code" id="lobbyRoomCode">------</span>
                  <button type="button" class="pill-btn" id="btnCopyCode">COPY</button>
                </div>
              </div>
              <div class="lobby-meta">
                <span id="lobbyCount">1 / 4</span>
                <span class="lobby-mode-pill">CROSS-PLAY</span>
              </div>
            </div>

            <div class="lobby-players" id="lobbyPlayersList"></div>
            <div class="form-error hidden" id="lobbyError"></div>

            <div class="modal-actions row-actions">
              <button type="button" class="btn btn-secondary" id="btnToggleReady">READY</button>
              <button type="button" class="btn btn-primary" id="btnStartMatch">START MATCH</button>
              <button type="button" class="btn btn-danger" id="btnLeaveRoom">LEAVE</button>
            </div>
            <p class="lobby-note" id="lobbyNote">Share the room code with desktop or mobile friends (2–4 players).</p>
          </div>
        </section>

        <!-- SETTINGS MODAL -->
        <section class="screen hidden" id="settingsModal">
          <div class="modal-panel settings-panel">
            <h2 class="modal-title neon-cyan">SETTINGS</h2>

            <div class="settings-grid">
              <div class="setting-group">
                <h3>AUDIO</h3>
                <label class="setting-row toggle-row">
                  <span>Mute All Audio</span>
                  <input type="checkbox" id="setMuted" />
                </label>
                <label class="setting-row">
                  <span>Master Volume <strong id="valMasterVol">70%</strong></span>
                  <input type="range" id="setMasterVol" min="0" max="100" step="5" />
                </label>
                <label class="setting-row">
                  <span>SFX Volume <strong id="valSfxVol">85%</strong></span>
                  <input type="range" id="setSfxVol" min="0" max="100" step="5" />
                </label>
              </div>

              <div class="setting-group">
                <h3>GRAPHICS</h3>
                <label class="setting-row">
                  <span>Quality Preset</span>
                  <select id="setGraphics">
                    <option value="low">Low (Battery Saver)</option>
                    <option value="medium">Medium (Balanced)</option>
                    <option value="high">High (Ultra Neon)</option>
                  </select>
                </label>
                <label class="setting-row">
                  <span>Camera View</span>
                  <select id="setCameraMode">
                    <option value="tps">3rd Person (Shoulder)</option>
                    <option value="fps">1st Person Blaster</option>
                  </select>
                </label>
              </div>

              <div class="setting-group">
                <h3>CONTROLS</h3>
                <label class="setting-row">
                  <span>Input Mode</span>
                  <select id="setControlMode">
                    <option value="auto">Auto Detect</option>
                    <option value="desktop">Desktop (WASD + Mouse)</option>
                    <option value="mobile">Mobile (Touch Joystick)</option>
                  </select>
                </label>
                <label class="setting-row">
                  <span>Look Sensitivity <strong id="valSens">1.0x</strong></span>
                  <input type="range" id="setSens" min="0.4" max="2.2" step="0.1" />
                </label>
                <label class="setting-row toggle-row">
                  <span>Invert Y-Axis</span>
                  <input type="checkbox" id="setInvertY" />
                </label>
              </div>
            </div>

            <div class="modal-actions row-actions">
              <button type="button" class="btn btn-primary" id="btnCloseSettings">DONE</button>
            </div>
          </div>
        </section>

        <!-- LOADING OVERLAY -->
        <div class="loading-overlay hidden" id="loadingOverlay">
          <div class="spinner"></div>
          <div class="loading-text" id="loadingText">Connecting to arena...</div>
        </div>

        <!-- ORIENTATION HINT (mobile portrait during gameplay) -->
        <div class="orientation-banner" id="orientationBanner">
          Rotate device to landscape for the best dual-thumb combat experience
        </div>

        <!-- TOAST NOTIFICATION -->
        <div class="toast hidden" id="toastNotification"></div>
      </div>
    `;

    this.overlay = this.container.querySelector('#menuOverlay');
    this.mainMenu = this.container.querySelector('#mainMenuScreen');
    this.joinModal = this.container.querySelector('#joinRoomModal');
    this.lobbyScreen = this.container.querySelector('#lobbyScreen');
    this.settingsModal = this.container.querySelector('#settingsModal');
    this.loadingOverlay = this.container.querySelector('#loadingOverlay');
    this.loadingText = this.container.querySelector('#loadingText');
    this.toastEl = this.container.querySelector('#toastNotification');

    this.statusDot = this.container.querySelector('#statusDot');
    this.statusText = this.container.querySelector('#statusText');
    this.quickMuteBtn = this.container.querySelector('#quickMuteBtn');
    this.installPwaBtn = this.container.querySelector('#installPwaBtn');

    this.playerNameInput = this.container.querySelector('#playerNameInput');
    this.roomCodeInput = this.container.querySelector('#roomCodeInput');
    this.joinRoomError = this.container.querySelector('#joinRoomError');

    this.lobbyRoomCode = this.container.querySelector('#lobbyRoomCode');
    this.lobbyCount = this.container.querySelector('#lobbyCount');
    this.lobbyPlayersList = this.container.querySelector('#lobbyPlayersList');
    this.lobbyError = this.container.querySelector('#lobbyError');
    this.lobbyNote = this.container.querySelector('#lobbyNote');
    this.btnToggleReady = this.container.querySelector('#btnToggleReady');
    this.btnStartMatch = this.container.querySelector('#btnStartMatch');

    // Settings inputs
    this.setMuted = this.container.querySelector('#setMuted');
    this.setMasterVol = this.container.querySelector('#setMasterVol');
    this.valMasterVol = this.container.querySelector('#valMasterVol');
    this.setSfxVol = this.container.querySelector('#setSfxVol');
    this.valSfxVol = this.container.querySelector('#valSfxVol');
    this.setGraphics = this.container.querySelector('#setGraphics');
    this.setCameraMode = this.container.querySelector('#setCameraMode');
    this.setControlMode = this.container.querySelector('#setControlMode');
    this.setSens = this.container.querySelector('#setSens');
    this.valSens = this.container.querySelector('#valSens');
    this.setInvertY = this.container.querySelector('#setInvertY');

    this.syncSettingsUI(this.settings);
    this._bindEvents();
  }

  _bindEvents() {
    this.playerNameInput.addEventListener('change', () => {
      this.callbacks.onNameChange?.(this.playerNameInput.value);
    });

    this.container.querySelector('#btnPlayOnline').addEventListener('click', () => {
      this.callbacks.onPlayOnline?.(this.playerNameInput.value);
    });

    this.container.querySelector('#btnCreateRoom').addEventListener('click', () => {
      this.callbacks.onCreateRoom?.(this.playerNameInput.value);
    });

    this.container.querySelector('#btnJoinRoom').addEventListener('click', () => {
      this.joinRoomError.classList.add('hidden');
      this.roomCodeInput.value = '';
      this._showOnly(this.joinModal);
      setTimeout(() => this.roomCodeInput.focus(), 60);
    });

    this.container.querySelector('#btnConfirmJoin').addEventListener('click', () => {
      this.callbacks.onJoinRoom?.(this.roomCodeInput.value, this.playerNameInput.value);
    });

    this.roomCodeInput.addEventListener('input', () => {
      this.roomCodeInput.value = this.roomCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    });

    this.roomCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.callbacks.onJoinRoom?.(this.roomCodeInput.value, this.playerNameInput.value);
      }
    });

    this.container.querySelector('#btnCancelJoin').addEventListener('click', () => {
      this.showMainMenu();
    });

    this.container.querySelector('#btnPracticeMode').addEventListener('click', () => {
      this.callbacks.onPracticeMode?.();
    });

    this.container.querySelector('#btnSettings').addEventListener('click', () => {
      this._showOnly(this.settingsModal);
    });

    this.container.querySelector('#btnCloseSettings').addEventListener('click', () => {
      this.showMainMenu();
    });

    this.quickMuteBtn.addEventListener('click', () => {
      this.settings.muted = !this.settings.muted;
      this.syncSettingsUI(this.settings);
      this.callbacks.onSettingsChange?.({ ...this.settings });
    });

    this.installPwaBtn.addEventListener('click', () => {
      this.callbacks.onInstallPwa?.();
    });

    // Lobby buttons
    this.container.querySelector('#btnCopyCode').addEventListener('click', async () => {
      const code = this.lobbyRoomCode.textContent.trim();
      try {
        await navigator.clipboard.writeText(code);
        this.showToast(`Room code ${code} copied!`);
      } catch {
        this.showToast(`Code: ${code}`);
      }
    });

    this.btnToggleReady.addEventListener('click', () => {
      this.callbacks.onToggleReady?.();
    });

    this.btnStartMatch.addEventListener('click', () => {
      this.callbacks.onStartMatch?.();
    });

    this.container.querySelector('#btnLeaveRoom').addEventListener('click', () => {
      this.callbacks.onLeaveRoom?.();
    });

    // Settings live updates
    const emitSettings = () => {
      this.settings = {
        ...this.settings,
        muted: this.setMuted.checked,
        masterVolume: Number(this.setMasterVol.value) / 100,
        sfxVolume: Number(this.setSfxVol.value) / 100,
        graphics: this.setGraphics.value,
        cameraMode: this.setCameraMode.value,
        controlMode: this.setControlMode.value,
        sensitivity: Number(this.setSens.value),
        invertY: this.setInvertY.checked
      };
      this.syncSettingsUI(this.settings);
      this.callbacks.onSettingsChange?.({ ...this.settings });
    };

    [
      this.setMuted,
      this.setMasterVol,
      this.setSfxVol,
      this.setGraphics,
      this.setCameraMode,
      this.setControlMode,
      this.setSens,
      this.setInvertY
    ].forEach((el) => el.addEventListener('input', emitSettings));
  }

  syncSettingsUI(settings) {
    this.settings = { ...this.settings, ...settings };
    this.playerNameInput.value = this.settings.playerName || 'Striker';
    this.setMuted.checked = Boolean(this.settings.muted);
    this.setMasterVol.value = Math.round((this.settings.masterVolume ?? 0.7) * 100);
    this.valMasterVol.textContent = `${this.setMasterVol.value}%`;
    this.setSfxVol.value = Math.round((this.settings.sfxVolume ?? 0.85) * 100);
    this.valSfxVol.textContent = `${this.setSfxVol.value}%`;
    this.setGraphics.value = this.settings.graphics || 'medium';
    this.setCameraMode.value = this.settings.cameraMode || 'tps';
    this.setControlMode.value = this.settings.controlMode || 'auto';
    this.setSens.value = Number(this.settings.sensitivity ?? 1.0).toFixed(1);
    this.valSens.textContent = `${this.setSens.value}x`;
    this.setInvertY.checked = Boolean(this.settings.invertY);
    this.quickMuteBtn.textContent = this.settings.muted ? 'MUTED' : 'AUDIO ON';
    this.quickMuteBtn.classList.toggle('muted', Boolean(this.settings.muted));
  }

  _showOnly(el) {
    this.overlay.classList.remove('hidden');
    [this.mainMenu, this.joinModal, this.lobbyScreen, this.settingsModal].forEach((s) => {
      s.classList.toggle('hidden', s !== el);
    });
  }

  showMainMenu() {
    this.overlay.classList.remove('gameplay-mode');
    this._showOnly(this.mainMenu);
  }

  showLobby(room, localPlayerId) {
    this.overlay.classList.remove('gameplay-mode');
    this._showOnly(this.lobbyScreen);
    this.updateLobby(room, localPlayerId);
  }

  updateLobby(room, localPlayerId) {
    if (!room) return;
    this.lobbyRoomCode.textContent = room.code;
    this.lobbyCount.textContent = `${room.players.length} / ${room.maxPlayers}`;
    this.lobbyError.classList.add('hidden');

    const me = room.players.find((p) => p.id === localPlayerId);
    const isHost = room.hostId === localPlayerId;
    const connected = room.players.filter((p) => p.connected);
    const allReady = connected.length >= room.minPlayers && connected.every((p) => p.isHost || p.ready);

    this.lobbyPlayersList.innerHTML = room.players
      .map((p) => {
        const badges = [];
        if (p.isHost) badges.push('<span class="badge host">HOST</span>');
        badges.push(`<span class="badge device">${p.deviceType === 'mobile' ? 'MOBILE' : 'DESKTOP'}</span>`);
        if (p.id === localPlayerId) badges.push('<span class="badge you">YOU</span>');
        const readyLabel = p.connected ? (p.isHost || p.ready ? 'READY' : 'WAITING') : 'OFFLINE';
        const readyClass = p.connected ? (p.isHost || p.ready ? 'ready' : 'waiting') : 'offline';
        return `
          <div class="lobby-player-row">
            <div class="lp-left">
              <span class="dot-lg" style="background:${p.colorHex}; box-shadow: 0 0 10px ${p.colorHex}"></span>
              <span class="lp-name">${this._escape(p.name)}</span>
              ${badges.join('')}
            </div>
            <span class="ready-pill ${readyClass}">${readyLabel}</span>
          </div>
        `;
      })
      .join('');

    this.btnToggleReady.classList.toggle('hidden', isHost);
    if (me) {
      this.btnToggleReady.textContent = me.ready ? 'CANCEL READY' : 'READY UP';
      this.btnToggleReady.classList.toggle('btn-accent', !me.ready);
      this.btnToggleReady.classList.toggle('btn-secondary', me.ready);
    }

    this.btnStartMatch.classList.toggle('hidden', !isHost);
    this.btnStartMatch.disabled = !allReady;

    if (connected.length < room.minPlayers) {
      this.lobbyNote.textContent = `Waiting for at least ${room.minPlayers} players to join room ${room.code}...`;
    } else if (!allReady) {
      this.lobbyNote.textContent = 'Waiting for all players to mark Ready.';
    } else if (isHost) {
      this.lobbyNote.textContent = 'Everyone is ready! Press START MATCH to begin.';
    } else {
      this.lobbyNote.textContent = 'Everyone is ready! Waiting for host to start...';
    }
  }

  hideAllScreens() {
    this.overlay.classList.add('gameplay-mode');
    [this.mainMenu, this.joinModal, this.lobbyScreen, this.settingsModal].forEach((s) => s.classList.add('hidden'));
  }

  showJoinError(msg) {
    this.joinRoomError.textContent = msg;
    this.joinRoomError.classList.remove('hidden');
  }

  showLobbyError(msg) {
    this.lobbyError.textContent = msg;
    this.lobbyError.classList.remove('hidden');
  }

  setLoading(active, text = 'Connecting to arena...') {
    this.loadingText.textContent = text;
    this.loadingOverlay.classList.toggle('hidden', !active);
  }

  setConnectionStatus(status, detail = '', pingMs = 0) {
    this.statusDot.className = `status-dot ${status}`;
    if (status === 'connected') {
      this.statusText.textContent = pingMs > 0 ? `ONLINE • ${pingMs}ms` : 'ONLINE';
    } else if (status === 'reconnecting') {
      this.statusText.textContent = 'RECONNECTING...';
    } else if (status === 'connecting') {
      this.statusText.textContent = 'CONNECTING...';
    } else if (status === 'error') {
      this.statusText.textContent = navigator.onLine ? 'SERVER WAKING / OFFLINE' : 'OFFLINE';
      this.statusText.title = detail;
    } else {
      this.statusText.textContent = navigator.onLine ? 'READY' : 'OFFLINE';
    }
  }

  setInstallAvailable(available) {
    this.installPwaBtn.classList.toggle('hidden', !available);
  }

  showToast(message, isError = false) {
    this.toastEl.textContent = message;
    this.toastEl.classList.toggle('error', isError);
    this.toastEl.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 3200);
  }

  _escape(str) {
    return String(str).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }
}
